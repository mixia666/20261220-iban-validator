import * as fs from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + "/" + name);

// Count lines: every LF ends a line; a trailing LF starts no further line.
// indexOf scans natively, far faster than a JS byte loop over megabytes.
let lines = 0;
for (let p = buf.indexOf(10); p >= 0; p = buf.indexOf(10, p + 1)) lines++;
if (buf.length > 0 && buf[buf.length - 1] !== 10) lines++;

const out = Buffer.alloc(lines * 11);
let o = 0;
let i = 0;
const len = buf.length;

for (let line = 0; line < lines; line++) {
  // One pass over the line's bytes: skip spaces, upper-case a-z.
  // pos = index among non-space characters.
  // The first four characters move to the end for the checksum, so their
  // values are stashed and applied after the rest.
  let pos = 0;
  let c0 = 0, c1 = 0;          // first two characters (upper-cased)
  let head0 = 0, head1 = 0, head2 = 0, head3 = 0; // values of first four
  let rem = 0;                 // running number mod 97 (reduced lazily)
  let bad = 0;
  while (i < len) {
    let b = buf[i++];
    if (b === 10) break;
    if (b === 32) continue;
    if (b >= 97 && b <= 122) b -= 32;
    if (pos === 0) c0 = b;
    else if (pos === 1) c1 = b;
    const isLetter = b >= 65 && b <= 90;
    const isDigit = b >= 48 && b <= 57;
    if (pos < 2) {
      if (!isLetter) bad = 1;
    } else if (pos < 4) {
      if (!isDigit) bad = 1;
    } else if (!isLetter && !isDigit) {
      bad = 1;
    }
    if (!bad || pos >= 4) {
      // value fed to the checksum: digit -> itself, letter -> 10..35
      const v = isDigit ? b - 48 : b - 55;
      if (pos < 4) {
        if (pos === 0) head0 = v;
        else if (pos === 1) head1 = v;
        else if (pos === 2) head2 = v;
        else head3 = v;
      } else if (isLetter || isDigit) {
        rem = isDigit ? rem * 10 + v : rem * 100 + v;
        if (rem > 10000000) rem %= 97;
      }
    }
    pos++;
  }
  const ccOk = c0 >= 65 && c0 <= 90 && c1 >= 65 && c1 <= 90;
  let valid = 0;
  if (ccOk && !bad && pos >= 15 && pos <= 34) {
    // Apply the first four characters (two letters, two digits) last.
    rem = rem * 100 + head0;
    rem = rem * 100 + head1;
    rem = rem * 10 + head2;
    rem = rem * 10 + head3;
    valid = rem % 97 === 1 ? 1 : 0;
  }
  out[o++] = ccOk ? c0 : 88; // 'X'
  out[o++] = ccOk ? c1 : 88;
  out[o++] = 32;
  if (valid) {
    out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73; out[o++] = 68;
  } else {
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68;
  }
  out[o++] = 10;
}

fs.mkdirSync(outDir, { recursive: true });
const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
fs.writeFileSync(outDir + "/" + outName, out.subarray(0, o));
