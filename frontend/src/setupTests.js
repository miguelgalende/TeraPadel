import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";
import { webcrypto } from "crypto";

// React Router usa estas API, que faltan en el entorno jsdom de CRA.
globalThis.TextDecoder ??= TextDecoder;
globalThis.TextEncoder ??= TextEncoder;
globalThis.crypto ??= webcrypto;
