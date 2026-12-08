<script>
  import Form from "./Form.svelte";
  import { replaceQuery } from "./url-state";

  const themes = ["system", "light", "dark"];
  const requestedTheme = new URLSearchParams(window.location.search).get("theme");
  let theme = themes.includes(requestedTheme) ? requestedTheme : "system";

  $: {
    document.documentElement.dataset.theme = theme;
    replaceQuery({ theme });
  }
</script>

<style>
  :global(html) {
    color-scheme: light dark;
    --page: light-dark(#edf2f6, #0d1420);
    --surface: light-dark(#ffffff, #172131);
    --field: light-dark(#f6f8fb, #202c3e);
    --line: light-dark(#d5dfe8, #35455b);
    --text: light-dark(#162635, #eaf0f8);
    --muted: light-dark(#526577, #a9b8cb);
    --accent: light-dark(#006a62, #76e2cc);
    --active: light-dark(#eaf6f3, #19363b);
    --shadow: light-dark(#1c3c4b0d, #00000028);
    font-family: system-ui, sans-serif;
  }

  :global(html[data-theme="light"]) {
    color-scheme: light;
  }

  :global(html[data-theme="dark"]) {
    color-scheme: dark;
  }

  :global(body) {
    margin: 0;
    background: var(--page);
    color: var(--text);
  }

  :global(*) {
    box-sizing: border-box;
  }

  :global(button),
  :global(input),
  :global(select) {
    font: inherit;
  }

  :global(:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 3px;
  }

  main {
    width: min(100% - 2rem, 67rem);
    margin: clamp(1.75rem, 6vw, 5rem) auto 1.75rem;
  }

  header {
    margin-bottom: clamp(1.25rem, 3vw, 2rem);
  }

  h1 {
    margin: 0;
    font-size: clamp(1.85rem, 4vw, 3rem);
    line-height: 1.12;
    letter-spacing: -0.035em;
  }

  header p {
    margin: 0.6rem 0 0;
    color: var(--muted);
  }

  footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem 1rem;
    margin-top: 1.25rem;
    color: var(--muted);
    font-size: 0.875rem;
  }

  footer a {
    color: inherit;
    text-underline-offset: 0.16em;
  }

  .theme {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .theme select {
    border: 1px solid var(--line);
    border-radius: 0.45rem;
    background: var(--surface);
    color: var(--text);
    padding: 0.35rem 0.45rem;
  }
</style>

<main>
  <header>
    <h1>Wage &amp; salary calculator</h1>
    <p>Compare pay across time periods and currencies.</p>
  </header>

  <Form />

  <footer>
    <a href="https://github.com/Tymek/wis">GitHub</a>
    <label class="theme">
      Theme
      <select bind:value={theme}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  </footer>
</main>
