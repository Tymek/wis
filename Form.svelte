<script>
  import { onDestroy } from "svelte";
  import { readNumber, replaceQuery } from "./url-state";

  const ids = ["h", "d", "w", "m", "y"];

  const names = ["Hourly", "Daily", "Weekly", "Monthly", "Yearly"];
  const scheduleLabels = ["Hours per day", "Days per week", "Weeks per month", "Months per year"];

  const currencies = [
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
  const dateFormatter = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  const isRate = (rate) => Number.isFinite(rate) && rate > 0;

  function readCurrency(value) {
    const code = typeof value === "string" ? value.toUpperCase() : undefined;
    return currencies.some((currency) => currency.code === code) ? code : undefined;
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
    manualRate = undefined;

    try {
      window.localStorage.setItem(currencyStorageKey, JSON.stringify(currentPair));
    } catch {
      // The form still works when local storage is unavailable.
    }
  }

  async function loadRate(base, quote) {
    const request = new AbortController();
    rateRequest = request;
    rateLoading = true;
    rateFailed = false;
    const timeout = setTimeout(() => request.abort(), 10000);

    try {
      const response = await fetch(
        `https://api.frankfurter.dev/v2/rate/${base}/${quote}`,
        { signal: request.signal }
      );
      if (!response.ok) throw new Error("Could not load the exchange rate");

      const { rate, date } = await response.json();
      const publishedOn = new Date(date);
      if (!isRate(rate) || typeof date !== "string" || !Number.isFinite(+publishedOn)) {
        throw new Error("Invalid exchange rate");
      }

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
  $: conversionRate = baseCurrency === quoteCurrency
    ? 1
    : useManualRate ? manualRate : publishedRate;
  $: currencyFormatter = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: quoteCurrency,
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

  function swapCurrencies() {
    [baseCurrency, quoteCurrency] = [quoteCurrency, baseCurrency];
  }
</script>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.8fr);
    grid-template-areas:
      "conversion amounts"
      "schedule amounts";
    align-items: start;
    gap: 1rem;
  }

  .panel {
    min-width: 0;
    padding: clamp(0.9rem, 2.2vw, 1.45rem);
    border: 1px solid var(--line);
    border-radius: 0.9rem;
    background: var(--surface);
    box-shadow: 0 0.3rem 1rem var(--shadow);
  }

  .conversion { grid-area: conversion; }
  .amounts {
    grid-area: amounts;
    align-self: stretch;
    display: flex;
    flex-direction: column;
  }
  .schedule { grid-area: schedule; }

  h2 {
    margin: 0;
    font-size: 1.125rem;
    letter-spacing: -0.015em;
  }

  .description {
    margin: 0.35rem 0 1.2rem;
    color: var(--muted);
    font-size: 0.875rem;
  }

  .conversionHeader,
  .scheduleRow {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
  }

  .conversionHeader input,
  .manual input {
    width: 1.05rem;
    height: 1.05rem;
    accent-color: var(--accent);
  }

  .pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: end;
    gap: 0.45rem;
    margin: 1rem 0 0.8rem;
  }

  .pair label,
  .manualInput {
    display: grid;
    gap: 0.3rem;
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 600;
  }

  select,
  button,
  input[type="number"] {
    min-width: 0;
    max-width: 100%;
    border: 1px solid var(--line);
    border-radius: 0.5rem;
    background: var(--field);
    color: var(--text);
  }

  select,
  button {
    cursor: pointer;
  }

  select {
    min-height: 2.6rem;
    padding: 0.35rem;
    font-family: system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
    font-size: 1rem;
  }

  button {
    padding: 0.3rem 0.55rem;
  }

  .swap {
    min-height: 2.6rem;
    color: var(--accent);
    font-size: 1.2rem;
  }

  button:hover,
  select:hover {
    border-color: var(--accent);
  }

  .manual {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    color: var(--muted);
    font-size: 0.875rem;
  }

  .manualInput {
    margin-top: 0.65rem;
  }

  .rateStatus {
    margin: 0.9rem 0 0;
    padding-top: 0.8rem;
    border-top: 1px solid var(--line);
    font-size: 0.875rem;
  }

  .rateStatus:empty {
    display: none;
  }

  .rate {
    color: var(--accent);
    font-weight: 650;
    font-variant-numeric: tabular-nums;
  }

  .rateMeta {
    display: block;
    margin-top: 0.25rem;
    color: var(--muted);
    font-size: 0.75rem;
  }

  .rateMeta a {
    color: inherit;
    text-underline-offset: 0.15em;
  }

  .scheduleSettings {
    display: grid;
    margin-top: 0.8rem;
    gap: 0.55rem;
  }

  .scheduleRow {
    font-size: 0.875rem;
  }

  .scheduleRow input {
    width: 5rem;
  }

  input[type="number"] {
    padding: 0.5rem 0.6rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  input[type="number"]::placeholder {
    color: var(--muted);
  }

  table {
    flex: 1;
    width: 100%;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0 0.35rem;
    text-align: left;
  }

  thead th {
    padding: 0 0.55rem 0.35rem;
    color: var(--muted);
    font-size: 0.78rem;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  thead th:not(:first-child) {
    text-align: right;
  }

  tbody th,
  tbody td {
    padding: 0.5rem 0.55rem;
    border-bottom: 1px solid var(--line);
  }

  tbody th {
    font-size: 0.95rem;
    font-weight: 650;
  }

  .periodDetail {
    display: block;
    color: var(--muted);
    font-size: 0.73rem;
    font-weight: 400;
  }

  .amountInput {
    width: 100%;
  }

  .active th,
  .active td {
    border-color: transparent;
    background: var(--active);
  }

  .active th {
    border-radius: 0.45rem 0 0 0.45rem;
    color: var(--accent);
  }

  .active td:last-child {
    border-radius: 0 0.45rem 0.45rem 0;
  }

  .active .amountInput {
    border-color: var(--accent);
  }

  .converted {
    color: var(--accent);
    text-align: right;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }

  .empty {
    color: var(--muted);
  }

  @media (max-width: 46rem) {
    form {
      grid-template-columns: minmax(0, 1fr);
      grid-template-areas: "conversion" "amounts" "schedule";
    }
  }

  @media (max-width: 27rem) {
    thead th,
    tbody th,
    tbody td {
      padding-inline: 0.3rem;
    }

    .converted,
    .amountInput {
      font-size: 0.875rem;
    }
  }
</style>

<form on:submit|preventDefault>
  <section class="panel conversion" aria-labelledby="conversion-heading">
    <div class="conversionHeader">
      <h2 id="conversion-heading">Currency conversion</h2>
      <input type="checkbox" aria-labelledby="conversion-heading" bind:checked={showCurrencyConversion} />
    </div>
    {#if showCurrencyConversion}
      <div class="pair">
        <label>
          From
          <select bind:value={baseCurrency}>
            {#each currencies as { code, flag }}
              <option value={code}>{flag} {code}</option>
            {/each}
          </select>
        </label>
        <button type="button" class="swap" aria-label="Swap currencies" title="Swap currencies" on:click={swapCurrencies}>⇄</button>
        <label>
          To
          <select bind:value={quoteCurrency}>
            {#each currencies as { code, flag }}
              <option value={code}>{flag} {code}</option>
            {/each}
          </select>
        </label>
      </div>
      {#if baseCurrency !== quoteCurrency}
        <label class="manual">
          <input type="checkbox" bind:checked={useManualRate} />
          Manual rate
        </label>
        {#if useManualRate}
          <label class="manualInput">
            {quoteCurrency} per {baseCurrency}
            <input type="number" min="0" step="any" bind:value={manualRate} />
          </label>
        {/if}
      {/if}
      <div class="rateStatus" role="status">
        {#if rateLoading}
          Loading exchange rate…
        {:else if rateFailed}
          Could not load the exchange rate.
          <button type="button" on:click={() => loadRate(baseCurrency, quoteCurrency)}>Retry</button>
        {:else if isRate(conversionRate)}
          <span class="rate">1 {baseCurrency} = {decimalFormatter.format(conversionRate)} {quoteCurrency}</span>
          {#if rateDate}
            <span class="rateMeta">
              <time datetime={rateDate}>{dateFormatter.format(new Date(rateDate))}</time>
              · <a href="https://frankfurter.dev/">Frankfurter</a>
            </span>
          {/if}
        {/if}
      </div>
    {/if}
  </section>

  <section class="panel amounts" aria-labelledby="amounts-heading">
    <h2 id="amounts-heading">Pay by period</h2>
    <p class="description">Enter your pay in any row to estimate the other periods.</p>
    <table>
      <thead>
        <tr>
          <th scope="col">Period</th>
          <th scope="col">{showCurrencyConversion ? baseCurrency : "Amount"}</th>
          {#if showCurrencyConversion}
            <th scope="col">{quoteCurrency} converted</th>
          {/if}
        </tr>
      </thead>
      <tbody>
        {#each ids as id, index}
          <tr class:active={locked === id}>
            <th scope="row">
              {names[index]}
              {#if id === "w" && Number.isFinite(weeklyHours)}
                <span class="periodDetail">{weeklyHours} h/week</span>
              {:else if id === "m" && Number.isFinite(monthlyHours)}
                <span class="periodDetail">{monthlyHours} h/month</span>
              {:else if id === "y" && Number.isFinite(yearlyDays)}
                <span class="periodDetail">{yearlyDays} days/year</span>
              {/if}
            </th>
            <td>
              <input
                class="amountInput"
                aria-label={names[index] + " pay"}
                inputmode="decimal"
                type="number"
                step=".01"
                placeholder="0.00"
                value={locked === id
                  ? value
                  : Number.isFinite(values[index]) ? values[index].toFixed(2) : ""}
                on:input={(event) => editAmount(id, event.currentTarget.valueAsNumber)}
              />
            </td>
            {#if showCurrencyConversion}
              <td class="converted">
                {#if isRate(conversionRate) && Number.isFinite(values[index] * conversionRate)}
                  {currencyFormatter.format(values[index] * conversionRate)}
                {:else}
                  <span class="empty">—</span>
                {/if}
              </td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </section>

  <section class="panel schedule" aria-labelledby="schedule-heading">
    <h2 id="schedule-heading">Work schedule</h2>
    <div class="scheduleSettings">
      {#each scheduleLabels as label, index}
        <label class="scheduleRow">
          {label}
          <input type="number" inputmode="decimal" step="any" placeholder="0" bind:value={multipliers[index]} />
        </label>
      {/each}
    </div>
  </section>
</form>
