<script>
  import { onDestroy } from "svelte";
  import { readNumber, replaceQuery } from "./url-state";

  const ids = ["h", "d", "w", "m", "y"];

  const names = ["hourly wage", "daily income", "weekly salary", "monthly salary", "income per year"];
  const scheduleLabels = ["Hours per day", "Days per week", "Weeks per month", "Months per year"];

  const fiatCurrencies = [
    { code: "AUD", flag: "🇦🇺" },
    { code: "CAD", flag: "🇨🇦" },
    { code: "CHF", flag: "🇨🇭" },
    { code: "CNY", flag: "🇨🇳" },
    { code: "CZK", flag: "🇨🇿" },
    { code: "DKK", flag: "🇩🇰" },
    { code: "EUR", flag: "🇪🇺" },
    { code: "GBP", flag: "🇬🇧" },
    { code: "HUF", flag: "🇭🇺" },
    { code: "INR", flag: "🇮🇳" },
    { code: "JPY", flag: "🇯🇵" },
    { code: "NOK", flag: "🇳🇴" },
    { code: "NZD", flag: "🇳🇿" },
    { code: "PLN", flag: "🇵🇱" },
    { code: "SEK", flag: "🇸🇪" },
    { code: "USD", flag: "🇺🇸" },
  ];

  const cryptoCurrencies = [
    { code: "BTC", flag: "🪙" },
    { code: "ETH", flag: "💎" },
    { code: "SOL", flag: "☀️" },
  ];

  const currencyGroups = [
    { label: "Currencies", options: fiatCurrencies },
    { label: "Crypto", options: cryptoCurrencies },
  ];

  const params = new URLSearchParams(window.location.search);
  const currencyStorageKey = "wis.currencies";
  const savedPair = readSavedPair();
  const defaultMultipliers = [8, 5, 4, 12];
  const multiplierParams = params.get("multipliers")?.split(",");
  const initialPeriod = params.get("period");

  let multipliers = defaultMultipliers.map((fallback, index) => {
    const item = multiplierParams?.[index];
    return item === "" ? undefined : readNumber(item) ?? fallback;
  });
  let locked = ids.includes(initialPeriod) ? initialPeriod : "m";
  let value = readNumber(params.get("amount"));
  let showCurrencyConversion = params.get("convert") !== "0";
  let baseCurrency = readCurrency(params.get("from")) ?? readCurrency(savedPair.from) ?? "USD";
  let quoteCurrency = readCurrency(params.get("to")) ?? readCurrency(savedPair.to) ?? "EUR";
  let currentPair = { from: baseCurrency, to: quoteCurrency };
  let manualRate = readNumber(params.get("rate"));
  let useManualRate = params.has("manual") ? params.get("manual") === "1" : manualRate !== undefined;
  let publishedRate;
  let rateDate;
  let rateLoading = false;
  let rateFailed = false;
  let rateRequest;

  const decimalFormatter = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 12,
  });
  const manualFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 12,
  });
  const preciseAmountFormatter = new Intl.NumberFormat("en-US", {
    useGrouping: false,
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  });
  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  const isRate = (rate) => Number.isFinite(rate) && rate > 0;

  function isCrypto(code) {
    return cryptoCurrencies.some((currency) => currency.code === code);
  }

  function readCurrency(value) {
    const code = typeof value === "string" ? value.toUpperCase() : undefined;
    return isCrypto(code) || fiatCurrencies.some((currency) => currency.code === code)
      ? code
      : undefined;
  }

  function readSavedPair() {
    try {
      return JSON.parse(window.localStorage.getItem(currencyStorageKey)) ?? {};
    } catch {
      return {};
    }
  }

  function rememberPair(from, to) {
    if (from === currentPair.from && to === currentPair.to) return;

    currentPair = { from, to };

    try {
      window.localStorage.setItem(currencyStorageKey, JSON.stringify(currentPair));
    } catch {
      // The form still works when local storage is unavailable.
    }
  }

  async function fetchRate(base, quote, signal) {
    const invert = !isCrypto(base) && isCrypto(quote);
    if (isCrypto(base) || invert) {
      const source = invert ? quote : base;
      const target = invert ? base : quote;
      const response = await fetch(
        `https://api.coinbase.com/v2/exchange-rates?currency=${source}`,
        { signal }
      );
      if (!response.ok) throw new Error("Could not load the crypto exchange rate");

      const { data } = await response.json();
      const rate = Number(data?.rates?.[target]);
      if (data?.currency !== source || !isRate(rate)) {
        throw new Error("Invalid crypto exchange rate");
      }

      return { rate: invert ? 1 / rate : rate };
    }

    const response = await fetch(
      `https://api.frankfurter.dev/v2/rate/${base}/${quote}`,
      { signal }
    );
    if (!response.ok) throw new Error("Could not load the exchange rate");

    const { rate, date } = await response.json();
    if (typeof date !== "string" || !Number.isFinite(Date.parse(date))) {
      throw new Error("Invalid exchange rate date");
    }

    return { rate, date };
  }

  async function loadRate(base, quote) {
    const request = new AbortController();
    rateRequest = request;
    rateLoading = true;
    rateFailed = false;
    const timeout = setTimeout(() => request.abort(), 10000);

    try {
      const { rate, date } = await fetchRate(base, quote, request.signal);
      if (!isRate(rate)) throw new Error("Invalid exchange rate");

      if (rateRequest === request) {
        publishedRate = rate;
        rateDate = date;
      }
    } catch {
      if (rateRequest === request) rateFailed = true;
    } finally {
      clearTimeout(timeout);
      if (rateRequest === request) {
        rateRequest = undefined;
        rateLoading = false;
      }
    }
  }

  function updateRate(enabled, base, quote, manual) {
    if (rateRequest) rateRequest.abort();
    rateRequest = undefined;
    publishedRate = undefined;
    rateDate = undefined;
    rateLoading = false;
    rateFailed = false;

    if (enabled && !manual && base !== quote) loadRate(base, quote);
  }

  onDestroy(() => {
    if (rateRequest) rateRequest.abort();
    rateRequest = undefined;
  });

  $: rememberPair(baseCurrency, quoteCurrency);
  $: updateRate(showCurrencyConversion, baseCurrency, quoteCurrency, useManualRate);
  $: replaceQuery({
    period: locked,
    amount: value,
    multipliers: multipliers.join(","),
    convert: showCurrencyConversion ? "1" : "0",
    from: baseCurrency,
    to: quoteCurrency,
    manual: useManualRate ? "1" : "0",
    rate: manualRate,
  });
  $: conversionRate = useManualRate
    ? manualRate
    : baseCurrency === quoteCurrency ? 1 : publishedRate;
  $: preciseAmounts = useManualRate || isCrypto(baseCurrency);
  $: cryptoPair = isCrypto(baseCurrency) || isCrypto(quoteCurrency);
  $: currencyFormatter = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: quoteCurrency,
    maximumFractionDigits: isCrypto(quoteCurrency) ? 8 : undefined,
  });

  $: lockedIndex = ids.findIndex((id) => id === locked);
  $: weeklyHours = multipliers[0] * multipliers[1];
  $: monthlyHours = weeklyHours * multipliers[2];
  $: yearlyDays = multipliers[1] * multipliers[2] * multipliers[3];

  $: values = ids.map((id, index) => {
    if (index === lockedIndex) {
      return value;
    }

    const isSmallerUnit = index < lockedIndex;

    const multipliersArray = isSmallerUnit
      ? multipliers.slice(index, lockedIndex)
      : multipliers.slice(lockedIndex, index);

    const multiplierValue = multipliersArray.reduce(
      (prev, curr) => prev * curr,
      1
    );

    return isSmallerUnit ? value / multiplierValue : value * multiplierValue;
  });

  function editAmount(id, amount) {
    locked = id;
    value = Number.isFinite(amount) ? amount : undefined;
  }

  function displayAmount(amount, precise) {
    if (!Number.isFinite(amount)) return "";
    return precise ? preciseAmountFormatter.format(amount) : amount.toFixed(2);
  }
</script>

<style>
  .amounts {
    overflow-x: auto;
  }

  table {
    margin: 0 auto;
    border-spacing: 2px 0;
    text-align: left;
  }

  td,
  th {
    padding: 0.2rem 0.5rem;
    vertical-align: middle;
  }

  tbody th {
    font-weight: normal;
    white-space: nowrap;
  }

  tbody tr {
    height: 2.5rem;
  }

  input[type="number"],
  select,
  button {
    border: 1px solid var(--line);
    border-radius: 0.25rem;
    background: var(--field);
    color: var(--text);
  }

  input[type="number"] {
    height: 2rem;
    padding: 0.25rem 0.45rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .amountInput {
    width: clamp(5.5rem, 19vw, 11.5rem);
  }

  .multiplier {
    /* Each multiplier connects this row to the row above. */
    position: absolute;
    top: 0;
    left: 50%;
    width: 4.5rem;
    transform: translate(-50%, -50%);
  }

  .multiplierColumn {
    position: relative;
    min-width: 5.5rem;
  }

  .multiplierColumn,
  .exchangedValue {
    text-align: center;
  }

  .total,
  .exchangedValue {
    white-space: nowrap;
  }

  .exchangedValue {
    font-variant-numeric: tabular-nums;
  }

  .currencyExchange {
    padding: 1rem 0;
  }

  .currencyControls {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 0.5rem 1rem;
    margin-top: 0.75rem;
  }

  select {
    padding: 0.2em 0.35em;
    font-family: sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji";
  }

  .conversionRateInput {
    width: 7em;
  }

  .rateStatus {
    margin: 0.6rem 0 0;
  }

  .rateStatus:empty {
    display: none;
  }

  .rateSource {
    color: var(--muted);
    font-size: 0.8rem;
    text-underline-offset: 0.12em;
  }
</style>

<form on:submit|preventDefault>
  <div class="amounts">
    <table aria-label="Pay by period">
      <thead>
        <tr>
          <th aria-label="Active amount"></th>
          <th scope="col">Amount</th>
          <th scope="col">Description</th>
          <th scope="col" class="multiplierColumn">Multiplier</th>
          <th aria-label="Schedule total"></th>
          {#if showCurrencyConversion}
            <th scope="col" class="exchangedValue">
              Converted{useManualRate ? "" : ` (${quoteCurrency})`}
            </th>
          {/if}
        </tr>
      </thead>
      <tbody>
        {#each ids as id, index}
          <tr>
            <td>
              <input type="radio" aria-label={names[index] + " selected"} checked={locked === id} disabled />
            </td>
            <td>
              <input
                class="amountInput"
                aria-label={names[index]}
                inputmode="decimal"
                type="number"
                step={preciseAmounts ? "any" : ".01"}
                placeholder="0.00"
                value={locked === id ? value : displayAmount(values[index], preciseAmounts)}
                on:input={(event) => editAmount(id, event.currentTarget.valueAsNumber)}
              />
            </td>
            <th scope="row">{names[index]}</th>
            <td class="multiplierColumn">
              {#if index > 0}
                <input
                  class="multiplier"
                  aria-label={scheduleLabels[index - 1]}
                  inputmode="decimal"
                  type="number"
                  step="any"
                  placeholder="0"
                  bind:value={multipliers[index - 1]}
                />
              {/if}
            </td>
            <td class="total">
              {#if id === "w" && Number.isFinite(weeklyHours)}
                {weeklyHours} h/week
              {:else if id === "m" && Number.isFinite(monthlyHours)}
                {monthlyHours} h/month
              {:else if id === "y" && Number.isFinite(yearlyDays)}
                {yearlyDays} days/year
              {/if}
            </td>
            {#if showCurrencyConversion}
              <td class="exchangedValue">
                {#if isRate(conversionRate) && Number.isFinite(values[index] * conversionRate)}
                  {(useManualRate ? manualFormatter : currencyFormatter).format(values[index] * conversionRate)}
                {:else}
                  —
                {/if}
              </td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <div class="currencyExchange">
    <label>
      <input type="checkbox" bind:checked={showCurrencyConversion} />
      Currency conversion
    </label>
    {#if showCurrencyConversion}
      <div class="currencyControls">
        {#if !useManualRate}
          <label>
            From
            <select bind:value={baseCurrency}>
              {#each currencyGroups as { label, options }}
                <optgroup {label}>
                  {#each options as { code, flag }}
                    <option value={code}>{flag} {code}</option>
                  {/each}
                </optgroup>
              {/each}
            </select>
          </label>
          <label>
            To
            <select bind:value={quoteCurrency}>
              {#each currencyGroups as { label, options }}
                <optgroup {label}>
                  {#each options as { code, flag }}
                    <option value={code}>{flag} {code}</option>
                  {/each}
                </optgroup>
              {/each}
            </select>
          </label>
        {/if}
        <label>
          <input type="checkbox" bind:checked={useManualRate} />
          Manual rate
        </label>
        {#if useManualRate}
          <label>
            Multiply by
            <input
              class="conversionRateInput"
              type="number"
              min="0"
              step="any"
              bind:value={manualRate}
            />
          </label>
        {/if}
      </div>
      {#if !useManualRate}
        <div class="rateStatus" role="status">
          {#if rateLoading}
            Loading exchange rate…
          {:else if rateFailed}
            Could not load the exchange rate.
            <button type="button" on:click={() => loadRate(baseCurrency, quoteCurrency)}>Retry</button>
          {:else if isRate(conversionRate)}
            1 {baseCurrency} = {decimalFormatter.format(conversionRate)} {quoteCurrency}
            {#if rateDate}
              · <time datetime={rateDate}>{dateFormatter.format(new Date(rateDate))}</time>
              · <a class="rateSource" href="https://frankfurter.dev/">Frankfurter</a>
            {:else if cryptoPair && baseCurrency !== quoteCurrency}
              · <a class="rateSource" href="https://www.coinbase.com/">Coinbase</a>
            {/if}
          {/if}
        </div>
      {/if}
    {/if}
  </div>
</form>
