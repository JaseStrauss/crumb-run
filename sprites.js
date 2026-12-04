// =====================================================================
//  SPRITES  (edit the pixel art here!)
// =====================================================================
// Each sprite is a list of 12 strings, 12 characters each.
// Every character is one pixel. The PALETTE says which color it is.
// "." means see-through (nothing drawn).
// Each art pixel is drawn 2x2 real pixels, so 12 x 2 = 24 = one tile.

const PALETTE = {
  K: "#1b1b2f", // dark outline
  G: "#c3c3d5", // mouse grey
  P: "#ff9fbf", // pink (ears, nose, tail)
  W: "#ffffff", // white (eye shine)
  O: "#ff9f43", // cat orange
  Y: "#ffd93d", // cheese yellow
  y: "#e0a800", // cheese shadow
  B: "#4b5bd6", // wall blue
  b: "#7f8cff", // wall highlight
  S: "#3a6cff", // scared cat blue
  s: "#d6e4ff", // scared cat light
  o: "#c4561a", // dark orange (tabby stripes)
  r: "#8b5a2b", // mouse hole rim (wood brown)
  h: "#000000", // mouse hole inside (pure black)
  D: "#ffb000", // gold crumb
  d: "#a86f00", // gold crumb shadow
  L: "#fff3a0", // gold crumb shine
};

const SPRITES = {
  // Mouse facing RIGHT. (We flip it in code to face left.)
  mouse1: [
    "............",
    "......KKK...",
    ".....KPPPK..",
    ".....KPPGK..",
    "...KKKGGGGK.",
    "..KGGGGGKWGK",
    "..KGGGGGKKGP",
    "PKGGGGGGGGGK",
    "P.KGGGGGGGK.",
    ".P.KGKKKGK..",
    "....K...K...",
    "............",
  ],
  mouse2: [
    "............",
    "......KKK...",
    ".....KPPPK..",
    ".....KPPGK..",
    "...KKKGGGGK.",
    "..KGGGGGKWGK",
    "..KGGGGGKKGP",
    ".KGGGGGGGGGK",
    "PPKGGGGGGGK.",
    "...KGKKKGK..",
    "...K.....K..",
    "............",
  ],

  // Cat A: ginger tabby - tall pointy ears, dark stripes. (2 walk frames)
  catA1: [
    "............",
    ".K........K.",
    ".KOK....KOK.",
    ".KOOKKKKOOK.",
    ".KOoOoOoOOK.",
    ".KOWKOOWKOK.",
    ".KOOOPPOOOK.",
    "..KOOOOOOK..",
    ".KOoOOOOoOK.",
    ".KOOoOOoOOK.",
    ".KOKKOOKKOK.",
    "..K..KK..K..",
  ],
  catA2: [
    "............",
    ".K........K.",
    ".KOK....KOK.",
    ".KOOKKKKOOK.",
    ".KOoOoOoOOK.",
    ".KOWKOOWKOK.",
    ".KOOOPPOOOK.",
    "..KOOOOOOK..",
    ".KOoOOOOoOK.",
    ".KOOoOOoOOK.",
    "..KOKKKKOK..",
    "..K......K..",
  ],
  // Alert: mouse is one tile away - ears perk up, eyes go wide.
  catAAlert: [
    ".K........K.",
    ".KOK....KOK.",
    ".KOOK..KOOK.",
    ".KOOOKKOOOK.",
    ".KOoOoOoOOK.",
    ".KWWKOOKWWK.",
    ".KOOOPPOOOK.",
    "..KOOOOOOK..",
    ".KOoOOOOoOK.",
    ".KOOoOOoOOK.",
    ".KOKKOOKKOK.",
    "..K..KK..K..",
  ],

  // Cat B: round pink ears, white muzzle, grey belly. (2 walk frames)
  catB1: [
    "............",
    "............",
    ".KK......KK.",
    ".KPOKKKKOPK.",
    ".KOOOOOOOOK.",
    ".KOWKOOWKOK.",
    ".KOOWPPWOOK.",
    "..KOWWWWOK..",
    ".KOOGGGGOOK.",
    ".KOOGGGGOOK.",
    ".KOKKOOKKOK.",
    "..K..KK..K..",
  ],
  catB2: [
    "............",
    "............",
    ".KK......KK.",
    ".KPOKKKKOPK.",
    ".KOOOOOOOOK.",
    ".KOWKOOWKOK.",
    ".KOOWPPWOOK.",
    "..KOWWWWOK..",
    ".KOOGGGGOOK.",
    ".KOOGGGGOOK.",
    "..KOKKKKOK..",
    "..K......K..",
  ],
  // Alert: ears perk up one row, eyes go wide.
  catBAlert: [
    "............",
    ".KK......KK.",
    ".KPK....KPK.",
    ".KPOKKKKOPK.",
    ".KOOOOOOOOK.",
    ".KWWKOOKWWK.",
    ".KOOWPPWOOK.",
    "..KOWWWWOK..",
    ".KOOGGGGOOK.",
    ".KOOGGGGOOK.",
    ".KOKKOOKKOK.",
    "..K..KK..K..",
  ],

  scaredCat: [
    "............",
    ".K........K.",
    ".KSK....KSK.",
    ".KSSKKKKSSK.",
    ".KSSSSSSSSK.",
    ".KSsSSSSsSK.",
    ".KSSSSSSSSK.",
    "..KsSsSsSK..",
    ".KSSSSSSSSK.",
    ".KSSSSSSSSK.",
    ".KSKKSSKKSK.",
    "..K..KK..K..",
  ],

  crumb: [
    "............",
    "............",
    "............",
    "............",
    ".....YY.....",
    "....YYYy....",
    "....YYyy....",
    ".....yy.....",
    "............",
    "............",
    "............",
    "............",
  ],

  // Mouse hole (both holes of a pair use the same art)
  mouseHole: [
    "............",
    "............",
    "...rrrrrr...",
    "..rrhhhhrr..",
    ".rrhhhhhhrr.",
    ".rhhhhhhhhr.",
    ".rhhhhhhhhr.",
    ".rrhhhhhhrr.",
    "..rrhhhhrr..",
    "...rrrrrr...",
    "............",
    "............",
  ],

  // Gold crumb: bigger than a crumb, outlined, with a shine and a sparkle.
  goldCrumb: [
    "..........W.",
    ".........WWW",
    "....KKKK..W.",
    "...KLLDDK...",
    "..KLWDDDDK..",
    "..KLDDDDdK..",
    "..KDDDDddK..",
    "..KDDDdddK..",
    "...KDdddK...",
    "....KKKK....",
    "............",
    "............",
  ],

  bigCheese: [
    "............",
    "............",
    "........KK..",
    "......KKYYK.",
    "....KKYYYYK.",
    "..KKYYYYYYK.",
    ".KYYyYYYYYK.",
    ".KYyyYYYyYK.",
    ".KYYYYYyyYK.",
    ".KYYyYYYYYK.",
    ".KKKKKKKKKK.",
    "............",
  ],

  wall: [
    "bbbbbbbbbbbb",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "bBBBBBBBBBBK",
    "KKKKKKKKKKKK",
  ],
};

// ---------------------------------------------------------------------
//  Sprite helpers
// ---------------------------------------------------------------------
// We "bake" each sprite once into a tiny hidden canvas (like a sticker),
// then stamp that sticker onto the game canvas. Faster than redrawing
// every pixel every frame.

const SPRITE_PIXEL_SIZE = 2; // 12 art pixels x 2 = 24 px tile

function bakeSprite(name, rows) {
  const size = rows.length;
  const canvas = document.createElement("canvas");
  canvas.width = size * SPRITE_PIXEL_SIZE;
  canvas.height = size * SPRITE_PIXEL_SIZE;
  const c = canvas.getContext("2d");

  rows.forEach((row, y) => {
    if (row.length !== size) {
      console.warn(`Sprite "${name}" row ${y} has ${row.length} chars (expected ${size})`);
    }
    for (let x = 0; x < row.length; x++) {
      const color = PALETTE[row[x]];
      if (!color) continue; // "." or unknown letter = see-through
      c.fillStyle = color;
      c.fillRect(x * SPRITE_PIXEL_SIZE, y * SPRITE_PIXEL_SIZE, SPRITE_PIXEL_SIZE, SPRITE_PIXEL_SIZE);
    }
  });
  return canvas;
}

// All baked sprites, by name: SPRITE_IMAGES.mouse1, SPRITE_IMAGES.wall, ...
const SPRITE_IMAGES = {};
for (const name in SPRITES) {
  SPRITE_IMAGES[name] = bakeSprite(name, SPRITES[name]);
}

// Draw a sprite with its top-left corner at (x, y).
// flipX = true mirrors it left-right (used for the mouse facing left).
function drawSprite(ctx, name, x, y, flipX) {
  const img = SPRITE_IMAGES[name];
  ctx.imageSmoothingEnabled = false; // keep pixels crisp
  if (flipX) {
    ctx.save();
    ctx.translate(x + img.width, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  } else {
    ctx.drawImage(img, x, y);
  }
}
