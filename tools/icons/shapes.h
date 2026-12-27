/* The drawings. One unit is one Dock pixel, y is up, and everything stands on z = 0.
 *
 * Sheets is the yardstick for the family:
 *   a plate 6 high with a 0.7 bevel, cuts 1.5 wide and 1.6 deep,
 *   an inlay 1.6 above the plate with a 0.6 bevel.
 * Change a number here and every icon that uses it follows. */

#define PLATE_TOP 6.f
#define PLATE_BEVEL .7f
#define CUT_HALF .75f
#define CUT_FLOOR 4.4f
#define INLAY_TOP 7.6f
#define INLAY_BEVEL .6f

/* --- flat outlines: less than nought inside, more outside --- */
static inline float circle(float x, float y, float r) { return sqrtf(x * x + y * y) - r; }
static inline float box(float x, float y, float w, float h, float r) {
  float a = fabsf(x) - w + r, b = fabsf(y) - h + r;
  return lesser(greater(a, b), 0) + sqrtf(greater(a, 0) * greater(a, 0) + greater(b, 0) * greater(b, 0)) - r;
}
static inline float line(float x, float y, float ax, float ay, float bx, float by) {
  float px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay;
  float t = within((px * dx + py * dy) / (dx * dx + dy * dy), 0, 1);
  px -= dx * t; py -= dy * t;
  return sqrtf(px * px + py * py);
}
/* Two outlines as one, with a soft seam k wide. */
static inline float both(float a, float b, float k) { /* where they overlap */
  float h = greater(k - fabsf(a - b), 0) / k;
  return greater(a, b) + h * h * k * .25f;
}
static inline float either(float a, float b, float k) { return -both(-a, -b, k); }

/* --- from outline to thing --- */
static inline float raise(float outline, float z, float low, float high, float bevel) {
  float a = outline + bevel, b = fabsf(z - .5f * (low + high)) - .5f * (high - low) + bevel;
  return lesser(greater(a, b), 0) + sqrtf(greater(a, 0) * greater(a, 0) + greater(b, 0) * greater(b, 0)) - bevel;
}
static inline float pocket(float thing, float outline, float z, float floor_, float lip) {
  return both(thing, -raise(outline, z, floor_, floor_ + 40, .5f), lip);
}
static inline float bowl(float thing, float x, float y, float z, float r, float deep, float lip) {
  float R = (r * r + deep * deep) / (2 * deep), up = z - (PLATE_TOP + R - deep);
  return both(thing, R - sqrtf(x * x + y * y + up * up), lip);
}
static inline int rim(float outline, float z, float top, float bevel) {
  return outline > -bevel * 1.05f && z > top - bevel * 1.05f ? EDGE : PLATE;
}

typedef struct { float d; int m; } Thing;
static inline void put(Thing *t, float d, int m) { if (d < t->d) { t->d = d; t->m = m; } }
static inline Thing plate_of(float outline, float z, float top, float bevel) {
  return (Thing){raise(outline, z, 0, top, bevel), rim(outline, z, top, bevel)};
}
static inline Thing plate(float outline, float z) { return plate_of(outline, z, PLATE_TOP, PLATE_BEVEL); }
static inline void carve(Thing *t, float outline, float z, float floor_, float lip, int m) {
  float c = pocket(t->d, outline, z, floor_, lip);
  if (c > t->d + .02f) t->m = m;
  t->d = c;
}
static inline void cut(Thing *t, float line_, float z) { carve(t, line_ - CUT_HALF, z, CUT_FLOOR, .3f, CUT); }
static inline void inlay(Thing *t, float outline, float z) { put(t, raise(outline, z, 3.f, INLAY_TOP, INLAY_BEVEL), INLAY); }

/* --- the icons --- */
static Thing files(float x, float y, float z) { /* two plates, and what stands between them */
  float tab = box(x + 10.5f, y - 9.5f, 10, 7, 4), back = either(box(x, y + 1, 20.5f, 14, 4.5f), tab, 1.5f);
  back = greater(back, -x - 20.5f);
  Thing t = plate_of(back, z, 4.4f, .6f);
  put(&t, raise(box(x, y - 1.5f, 16.5f, 9.8f, 1.6f), z, 4, 5.6f, .35f), INLAY);
  float front = both(box(x, y + 6.6f, 20.5f, 10.2f, 4.5f), -box(x, y - 4, 6.5f, 2.6f, 2.4f), 1.2f);
  put(&t, raise(front, z, 6, 8.8f, .7f), rim(front, z, 8.8f, .7f));
  return t;
}
static Thing agility(float x, float y, float z) { /* a page: a heading, two lines, and the cursor, lit */
  Thing t = plate(both(box(x, y, 16, 20.5f, 4.5f), (x + y - 26) * .70711f, 1.2f), z);
  float lines = lesser(line(x, y, -8.7f, .4f, 8.7f, .4f), line(x, y, -8.7f, -8.6f, -1.6f, -8.6f)) - 1.5f;
  carve(&t, lines, z, 4.2f, .35f, CUT);
  put(&t, raise(box(x + 3.4f, y - 10.2f, 6.8f, 3.5f, 1.5f), z, 3, 7.4f, .6f), INLAY);
  put(&t, raise(box(x - 3.9f, y + 8.6f, 1.5f, 3.8f, 1.3f), z, 3, 6.7f, .3f), GLOW);
  return t;
}
static Thing sheets(float x, float y, float z) { /* milled lines, and the one cell you are in */
  Thing t = plate(box(x, y, 19, 19, 5.5f), z);
  cut(&t, lesser(lesser(fabsf(y - 8.6f), fabsf(y + 5.4f)), greater(fabsf(x + 7.4f), y - 8.6f)), z);
  inlay(&t, box(x - 5.8f, y - 1.6f, 10.6f, 4.9f, 1.6f), z);
  return t;
}
static Thing pictures(float x, float y, float z) { /* a frame, two hills, and the sun, lit */
  float top = 7, view = box(x, y, 17.6f, 13.6f, 3);
  Thing t = plate_of(box(x, y, 21, 17, 5.5f), z, top, .7f);
  carve(&t, view, z, 1.6f, .35f, BACK);
  float near = both((y - 3.5f + fabsf(x + 6.5f) * .95f) * .725f, view + .1f, .2f);
  float far = both((y + 2 + fabsf(x - 9.5f) * .80f) * .78f, view + .1f, .2f);
  put(&t, raise(near, z, 1, 5.4f, .5f), INLAY);
  put(&t, raise(far, z, 1, 3.4f, .5f), SECOND);
  put(&t, raise(circle(x - 7, y - 6, 3.3f), z, 1, 3.6f, .8f), GLOW);
  return t;
}
static Thing paint(float x, float y, float z) { /* a palette: one well full, one half used, one clean */
  float disc = sqrtf(x * x * .93f + y * y) - 20;
  Thing t = plate(both(disc, -circle(x - 14.6f, y + 15.2f, 8.4f), 7), z);
  t.d = bowl(t.d, x + 8, y - 6.2f, z, 6.4f, 1.87f, .4f);
  t.d = bowl(t.d, x - 8.2f, y - 8.4f, z, 5, 1.6f, .4f);
  t.d = bowl(t.d, x + 6.4f, y + 9.2f, z, 4.6f, 1.53f, .4f);
  put(&t, raise(circle(x + 8, y - 6.2f, 5.5f), z, 2, 5.33f, .5f), INLAY);
  put(&t, raise(circle(x - 8.2f, y - 8.4f, 4), z, 2, 5.2f, .5f), SECOND);
  return t;
}
static Thing tasks(float x, float y, float z) { /* the thermostat's little brother, with a tick */
  Thing t = plate(circle(x, y, 20.5f), z);
  t.d = bowl(t.d, x, y, z, 16.5f, 2.2f, .5f);
  float tick = lesser(line(x, y, -7.6f, -.4f, -2.3f, -5.7f), line(x, y, -2.3f, -5.7f, 8, 4.9f)) - 2.1f;
  put(&t, raise(tick, z, 1, 6.2f, .5f), INLAY);
  return t;
}
static float can(float x, float y) { /* narrower at the foot */
  float top = 16, foot = -19, half = 15.5f - 2.6f * within((top - y) / (top - foot), 0, 1);
  return box(x, y - (top + foot) / 2, half, (top - foot) / 2, 4);
}
static Thing bin(float x, float y, float z) { /* what you threw away: nothing yet */
  Thing t = plate_of(can(x, y), z, 4.4f, .6f);
  carve(&t, box(x, y - 10, 12.6f, 4.2f, 2.5f), z, 2.6f, .35f, CUT);
  float side = greater(can(x, y), y - 8), ribs = lesser(fabsf(x), fabsf(fabsf(x) - 6.4f - (y - 1) * .05f));
  Thing front = plate_of(side, z, 8.4f, .7f);
  carve(&front, greater(ribs, fabsf(y + 5.6f) - 7.2f) - CUT_HALF, z, 6.8f, .3f, CUT);
  put(&t, front.d, front.m);
  return t;
}
static Thing bin_full(float x, float y, float z) { /* the same bin, with two sheets in it */
  Thing t = bin(x, y, z);
  put(&t, raise(box(x - 3, y - 10, 6.6f, 9.4f, 1.6f), z, 3, 6, .5f), INLAY);
  put(&t, raise(box(x + 5.5f, y - 8, 5.6f, 8.4f, 1.6f), z, 3, 5, .5f), SECOND);
  return t;
}
/* A quarter of a circle round (cx, cy), from the side to the top or foot, as a line. */
static inline float quarter(float x, float y, float cx, float cy, float r, float right, float up) {
  float px = (x - cx) * right, py = (y - cy) * up;
  if (px >= 0 && py >= 0) return fabsf(sqrtf(px * px + py * py) - r);
  return lesser(sqrtf((px - r) * (px - r) + py * py), sqrtf(px * px + (py - r) * (py - r)));
}
static Thing scout(float x, float y, float z) { /* the one who goes ahead: a way, and a light where it leads */
  Thing t = plate(box(x, y, 19, 19, 5.5f), z);
  cut(&t, lesser(quarter(x, y, 0, -9.5f, 9.5f, -1, 1), quarter(x, y, 0, 9.5f, 9.5f, 1, -1)), z);
  inlay(&t, circle(x + 9.5f, y + 10, 4), z);
  put(&t, raise(circle(x - 9.5f, y - 10, 4.2f), z, 3, 7, .5f), GLOW);
  return t;
}
static Thing settings(float x, float y, float z) { /* two tracks, and where each one stands */
  Thing t = plate(box(x, y, 19, 19, 5.5f), z);
  cut(&t, lesser(line(x, y, -12.5f, 6.5f, 12.5f, 6.5f), line(x, y, -12.5f, -6.5f, 12.5f, -6.5f)), z);
  inlay(&t, lesser(circle(x + 5.5f, y - 6.5f, 4.4f), circle(x - 5.5f, y + 6.5f, 4.4f)), z);
  return t;
}

static float shape(int icon, Vec p, int *m) {
  Thing t;
  switch (icon) {
#define ICON(name, number) case number: t = name(p.x, p.y, p.z); break;
    ICONS
#undef ICON
    default: t = (Thing){1e9, 0};
  }
  *m = t.m;
  return t.d;
}
