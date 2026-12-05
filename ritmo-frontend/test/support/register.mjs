// Se carga con node --import antes de las pruebas (ver "test" en package.json).
import { register } from "node:module";

register("./loader.mjs", import.meta.url);
