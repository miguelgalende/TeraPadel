export function Card({ as: Elemento = "div", className = "", ...props }) {
  return (
    <Elemento
      {...props}
      className={`rounded-tarjeta bg-superficie shadow-tarjeta ${className}`}
    />
  );
}
