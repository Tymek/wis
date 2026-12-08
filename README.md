# Wage & salary calculator

Compare hourly, daily, weekly, monthly and yearly pay using your own work
schedule. Fiat pairs use the latest published Frankfurter reference rate.
Pairs involving BTC, ETH, or SOL use Coinbase rates. Manual mode accepts a
multiplier and shows results without currency symbols.

## Run locally

Use Node.js 20.19+, 22.12+, or 24 and later.

```sh
npm ci
npm run dev
```

Open [localhost:5000](http://localhost:5000).

## Share calculator settings

Copy the URL from the address bar to share the selected pay period, amount,
multipliers, currency settings, and theme. For example:

```text
http://localhost:5000/?period=m&amount=3200&multipliers=8,5,4,12&convert=1&from=USD&to=EUR&manual=1&rate=0.92&theme=dark
```

Periods are `h`, `d`, `w`, `m`, and `y`. Multipliers follow the order of the
Multiplier column. Leave an entry empty to clear its field. Use `convert=0` to hide
currency conversion or `manual=0` to use the provider's rate. The available
themes are `system`, `light`, and `dark`. Currency codes in a link take precedence
over the pair saved in the browser. The default pair is USD to EUR.

## Deploy

Run `npm run build` and serve the generated `dist/` directory on a static host.
To check the production build locally, run `npm start`.
