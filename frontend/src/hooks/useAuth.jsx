import { useContext } from "react";
import { SesionContext } from "./SesionProvider";

export default function useAuth() {
  return useContext(SesionContext);
}
