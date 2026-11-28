import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

// React Router usa estas API, que faltan en el entorno jsdom de CRA.
globalThis.TextDecoder ??= TextDecoder;
globalThis.TextEncoder ??= TextEncoder;
