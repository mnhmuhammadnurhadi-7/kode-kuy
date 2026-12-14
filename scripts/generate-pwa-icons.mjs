import sharp from "sharp";

const sizes = [180, 192, 512];
await Promise.all(
  sizes.map((size) =>
    sharp("public/icon.svg")
      .resize(size, size)
      .png()
      .toFile(`public/icon-${size}.png`)
  )
);

console.log(`Generated PWA icons: ${sizes.join(", ")} px`);
