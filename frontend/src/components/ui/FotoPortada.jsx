import pequena from "../../assets/portada-480.webp";
import mediana from "../../assets/portada-768.webp";
import grande from "../../assets/portada-1280.webp";

export function FotoPortada({ className }) {
  return (
    <img
      src={mediana}
      srcSet={`${pequena} 480w, ${mediana} 768w, ${grande} 1280w`}
      sizes="(min-width: 1280px) 640px, (min-width: 768px) 52vw, calc(100vw - 2rem)"
      width="1280"
      height="853"
      alt=""
      fetchPriority="high"
      className={className}
    />
  );
}
