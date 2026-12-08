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
    --page: light-dark(#efefef, #211c18);
    --surface: light-dark(#f8f8f8, #312923);
    --field: light-dark(#fff, #27201b);
    --line: light-dark(#c1c5cb, #766353);
    --text: light-dark(#333, #f5eadc);
    --muted: light-dark(#626974, #c0ad9c);
    --primary: light-dark(#253854, #f7ddb3);
    --link: light-dark(#a03737, #ffab79);
    accent-color: light-dark(#0067c0, #ffd866);
    font-family: sans-serif;
  }

  :global(html[data-theme="light"]) {
    color-scheme: light;
  }

  :global(html[data-theme="dark"]) {
    color-scheme: dark;
  }

  :global(body) {
    margin: 0;
    min-height: 100dvh;
    display: grid;
    place-items: center;
    padding: 0.75rem;
    background: var(--page);
    color: var(--text);
  }

  :global(#app) {
    min-width: 0;
    max-width: 100%;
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
    outline: 2px solid var(--primary);
    outline-offset: 2px;
  }

  main {
    padding: 1rem;
    border: 1px solid var(--line);
    border-radius: 0.35rem;
    background: var(--surface);
    box-shadow: 0 0.25rem 0.75rem #0002;
    text-align: center;
  }

  header {
    margin-bottom: 1.5rem;
  }

  h1 {
    margin: 0.55rem 0 0;
    color: var(--primary);
    font-size: clamp(1.5rem, 4vw, 2rem);
  }

  header p {
    margin: 0.4rem 0 0.9rem;
    color: var(--muted);
  }

  header a {
    color: var(--link);
    text-underline-offset: 0.15em;
  }

  header a::before {
    content: "";
    display: inline-block;
    width: 1em;
    height: 1em;
    vertical-align: -0.15em;
    background: currentColor;
    mask: url("/github.svg") center / contain no-repeat;
  }

  .theme {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    color: var(--muted);
    font-size: 0.875rem;
  }

  .theme select {
    border: 1px solid var(--line);
    border-radius: 0.25rem;
    background: var(--field);
    color: var(--text);
    padding: 0.35rem 0.45rem;
  }
</style>

<main>
  <header>
    <h1>Wage ⇌ Income ⇌ Salary Calculator</h1>
    <p>For rough estimations &ndash; expect floating-point errors</p>
    <a href="https://github.com/Tymek/wis">
      github.com/Tymek/wis
    </a>
  </header>

  <Form />

  <footer>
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
