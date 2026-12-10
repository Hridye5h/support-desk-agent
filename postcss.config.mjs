// Tailwind v4 ships as a PostCSS plugin and reads its config from CSS
// (@theme in app/globals.css), so there is no tailwind.config.js in this repo.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
