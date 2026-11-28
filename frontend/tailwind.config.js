/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      colors: {
        marca: "#172554",
        lima: "#d7ff00",
        "lima-hover": "#c0e000",
        fondo: "#f5f7fb",
        superficie: "#ffffff",
        secundario: "#475569",
        borde: "#64748b",
        exito: "#166534",
        error: "#b91c1c",
        aviso: "#92400e",
      },
      fontFamily: {
        display: ["Barlow Condensed", "Arial Narrow", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      borderRadius: { control: "0.5rem", tarjeta: "0.75rem", panel: "1.25rem" },
      boxShadow: {
        tarjeta: "0 2px 10px rgb(23 37 84 / 8%)",
        flotante: "0 12px 32px rgb(23 37 84 / 18%)",
      },
      transitionDuration: { 180: "180ms" },
    },
  },
  plugins: [],
};
