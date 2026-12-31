// node scripts/minify.mjs in.js out.js in.css out.css : minifies with the tools Vite already installs (drops every comment)
import { readFileSync, writeFileSync } from "node:fs";
import { rolldown } from "rolldown";
import { transform } from "lightningcss";

const [inJs, outJs, inCss, outCss] = process.argv.slice(2);
const bundle = await rolldown({ input: inJs, treeshake: false, logLevel: "warn" });
await bundle.write({ file: outJs, format: "iife", minify: true, comments: false });
const css = transform({ filename: inCss, code: readFileSync(inCss), minify: true });
writeFileSync(outCss, css.code);
