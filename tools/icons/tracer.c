/* A small path tracer for one object lying on a tray, seen straight from above.
 *
 * The objects are distance fields, drawn in shapes.h. One unit is one Dock pixel
 * (an icon is 48 wide), y points up the screen and z towards you.
 * Every pixel gives five numbers: red, green, blue, coverage and shadow. */
#include <math.h>
#include <stdint.h>

typedef struct { float x, y, z; } Vec;

/* Must match the Look class in render.py, field for field. */
typedef struct {
  float plate[3], plate_shine, plate_rough;
  float edge[3], edge_rough;
  float cut[3];
  float inlay[3], inlay_shine, inlay_rough;
  float second[3];
  float glow[3];
  float lamp, room, card;
  float back[3];
  float tray;
  float lamp_x, lamp_y, lamp_z, lamp_size;
} Look;

enum { PLATE, EDGE, CUT, INLAY, GLOW, SECOND, BACK };

/* --- vectors and chance --- */
static inline float lesser(float a, float b) { return a < b ? a : b; }
static inline float greater(float a, float b) { return a > b ? a : b; }
static inline float within(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline Vec vec(float x, float y, float z) { Vec r = {x, y, z}; return r; }
static inline Vec from(const float *c) { return vec(c[0], c[1], c[2]); }
static inline Vec add(Vec a, Vec b) { return vec(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline Vec sub(Vec a, Vec b) { return vec(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline Vec mul(Vec a, float s) { return vec(a.x * s, a.y * s, a.z * s); }
static inline Vec tint(Vec a, Vec b) { return vec(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(Vec a, Vec b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline Vec unit(Vec a) { return mul(a, 1 / sqrtf(dot(a, a))); }
static inline float brightest(Vec a) { return greater(a.x, greater(a.y, a.z)); }

typedef struct { uint64_t s; } Dice;
static inline float roll(Dice *r) {
  r->s += 0x9e3779b97f4a7c15ull;
  uint64_t z = r->s;
  z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ull;
  z = (z ^ (z >> 27)) * 0x94d049bb133111ebull;
  z ^= z >> 31;
  return (z >> 40) * (1.f / 16777216.f);
}

/* Two directions at right angles to n. */
static inline void across(Vec n, Vec *a, Vec *b) {
  float s = n.z >= 0 ? 1 : -1, q = -1 / (s + n.z), r = n.x * n.y * q;
  *a = vec(1 + s * n.x * n.x * q, s * r, -s * n.x);
  *b = vec(r, s + n.y * n.y * q, -n.y);
}
static inline Vec scatter(Vec n, Dice *dice) {
  float u = roll(dice), turn = 6.2832f * roll(dice), r = sqrtf(u);
  Vec a, b;
  across(n, &a, &b);
  return add(add(mul(a, r * cosf(turn)), mul(b, r * sinf(turn))), mul(n, sqrtf(1 - u)));
}

/* --- the object --- */
#include "shapes.h"

static Vec facing(int icon, Vec p) {
  const float e = .006f;
  int m;
  float a = shape(icon, vec(p.x + e, p.y - e, p.z - e), &m), b = shape(icon, vec(p.x - e, p.y - e, p.z + e), &m);
  float c = shape(icon, vec(p.x - e, p.y + e, p.z - e), &m), d = shape(icon, vec(p.x + e, p.y + e, p.z + e), &m);
  return unit(vec(a - b - c + d, -a - b + c + d, -a + b - c + d));
}

/* How far a ray goes before it meets the object, or -1. Nothing is higher than CEILING. */
#define CEILING 14.f
static float meet(int icon, Vec from_, Vec way, float far, int *m) {
  float t = 0;
  if (from_.z > CEILING) {
    if (way.z >= 0) return -1;
    t = (CEILING - from_.z) / way.z;
  }
  for (int i = 0; i < 140 && t < far; i++) {
    Vec p = add(from_, mul(way, t));
    if (p.z > CEILING + .1f && way.z > 0) return -1;
    float s = shape(icon, p, m);
    if (s < .0015f) return t;
    t += s * .85f;
  }
  return -1;
}

/* --- the light: one soft square lamp up to the left, in a dim room --- */
typedef struct { Vec at, way, u, v; float size; } Lamp;

static Lamp hang(const Look *k) {
  Lamp l = {.at = vec(k->lamp_x, k->lamp_y, k->lamp_z), .size = k->lamp_size};
  l.way = unit(mul(l.at, -1));
  across(l.way, &l.u, &l.v);
  return l;
}
static inline Vec spot(const Lamp *l, float a, float b, float size) {
  return add(l->at, add(mul(l->u, a * size), mul(l->v, b * size)));
}
/* The room is brighter above and to the left. A white card low on that side is what the turned edges find. */
static Vec room(const Look *k, Vec d) {
  float side = d.y * .75f - d.x * .65f;
  float light = k->room * (.55f + .45f * d.y - .30f * d.x);
  light += k->card * expf(-powf((d.z - .16f) / .42f, 4)) * (side > 0 ? side : 0);
  if (light < .01f) light = .01f;
  return vec(light, light, light * 1.01f);
}
static Vec lamp_seen(const Look *k, const Lamp *l, Vec from_, Vec way, Vec power, int bounce) {
  float t = dot(sub(l->at, from_), l->way) / dot(way, l->way);
  if (t <= 0) return vec(0, 0, 0);
  Vec h = sub(add(from_, mul(way, t)), l->at);
  float a = dot(h, l->u) / l->size, b = dot(h, l->v) / l->size, r = a * a + b * b;
  if (r >= 1.6f) return vec(0, 0, 0);
  float light = k->lamp * expf(-1.1f * r), seen = light * brightest(power);
  float limit = bounce > 1 ? 2.5f : 9.f; /* no single stray ray may leave a white speck */
  return mul(power, light * (seen > limit ? limit / seen : 1));
}

/* --- what a surface is made of --- */
typedef struct { Vec colour; float shine, rough; } Stuff;

static Stuff stuff(const Look *k, int m) {
  switch (m) {
    case EDGE: return (Stuff){from(k->edge), .62f, k->edge_rough};
    case CUT: return (Stuff){from(k->cut), .04f, .6f};
    case BACK: return (Stuff){from(k->back), .04f, .6f};
    case INLAY: return (Stuff){from(k->inlay), k->inlay_shine, k->inlay_rough};
    case SECOND: return (Stuff){from(k->second), .05f, .5f};
    default: return (Stuff){from(k->plate), k->plate_shine, k->plate_rough};
  }
}

/* How much of the lamp and the sky the object hides from a point on the tray. */
static float shade(int icon, const Lamp *l, float px, float py, Dice *dice) {
  int m;
  Vec p = vec(px, py, 2.2f);
  float a = 2 * roll(dice) - 1, b = 2 * roll(dice) - 1;
  float lamp = meet(icon, p, unit(sub(spot(l, a, b, l->size * 1.7f), p)), 1e3, &m) > 0;
  float sky = meet(icon, p, scatter(vec(0, 0, 1), dice), 14, &m) > 0;
  return .62f * lamp + .38f * sky;
}

/* Follow one ray from the eye. Returns 0 if it only met the tray. */
static int follow(int icon, const Look *k, const Lamp *l, float px, float py, Dice *dice, Vec *light, float *shadow) {
  Vec at = vec(px, py, 60), way = vec(0, 0, -1), power = vec(1, 1, 1);
  int mirror = 1;
  for (int bounce = 0; bounce < 5; bounce++) {
    int m;
    float tray = way.z < 0 ? -at.z / way.z : 1e9, t = meet(icon, at, way, tray, &m);
    if (t < 0 && bounce == 0) { *shadow += shade(icon, l, px, py, dice); return 0; }
    if (t < 0) {
      if (tray < 1e8 && way.z < 0) { *light = add(*light, mul(power, k->tray)); break; }
      if (mirror) *light = add(*light, lamp_seen(k, l, at, way, power, bounce));
      *light = add(*light, tint(power, room(k, way)));
      break;
    }
    Vec p = add(at, mul(way, t)), n = facing(icon, p), eye = mul(way, -1);
    if (dot(n, way) > 0) n = mul(n, -1);
    if (m == GLOW) { *light = add(*light, tint(power, mul(from(k->glow), .55f + .45f * fabsf(dot(n, way))))); break; }

    Stuff s = stuff(k, m);
    float glance = s.shine + (1 - s.shine) * powf(1 - within(dot(n, eye), .02f, 1), 5) * .6f;
    float chance = within(glance, .15f, .85f);
    at = add(p, mul(n, .01f));
    if (roll(dice) < chance) { /* sheen */
      float a2 = s.rough * s.rough * s.rough * s.rough, u = roll(dice), turn = 6.2832f * roll(dice);
      float c = sqrtf((1 - u) / (1 + (a2 - 1) * u)), r = sqrtf(greater(0, 1 - c * c));
      Vec a, b;
      across(n, &a, &b);
      Vec half = add(add(mul(a, r * cosf(turn)), mul(b, r * sinf(turn))), mul(n, c));
      way = sub(mul(half, 2 * dot(eye, half)), eye);
      if (dot(way, n) <= 0) break;
      power = mul(power, glance / chance);
      mirror = 1;
    } else { /* matt */
      power = mul(tint(power, s.colour), (1 - glance) / (1 - chance));
      float a = 2 * roll(dice) - 1, b = 2 * roll(dice) - 1;
      Vec to = sub(spot(l, a, b, l->size), at);
      float far2 = dot(to, to);
      to = mul(to, 1 / sqrtf(far2));
      float here = dot(n, to), there = dot(to, mul(l->way, -1));
      int other;
      if (here > 0 && there > 0 && meet(icon, at, to, 1e3, &other) < 0)
        *light = add(*light, mul(power, k->lamp * expf(-1.1f * (a * a + b * b)) * here * there * 4 * l->size * l->size / (far2 * 3.14159f)));
      way = scatter(n, dice);
      mirror = 0;
    }
    if (bounce > 1) { /* let faint rays end */
      float left = brightest(power);
      if (roll(dice) > left) break;
      power = mul(power, 1 / greater(left, .05f));
    }
  }
  return 1;
}

/* Every step-th line from first, so that several threads can share a picture. */
void render(float *picture, int size, int first, int step, int rays, int icon, float width, const Look *k) {
  Lamp l = hang(k);
  for (int y = first; y < size; y += step)
    for (int x = 0; x < size; x++) {
      Dice dice = {((uint64_t)y * size + x) * 7919 + icon * 104729 + 17};
      Vec light = vec(0, 0, 0);
      float covered = 0, shadow = 0;
      for (int i = 0; i < rays; i++) { /* spread over a hair more than one pixel */
        float gx = (i % 16 + roll(&dice)) / 16, gy = ((i / 16) % 16 + roll(&dice)) / 16;
        float px = ((x + .5f + (gx - .5f) * 1.15f) / size - .5f) * width;
        float py = (.5f - (y + .5f + (gy - .5f) * 1.15f) / size) * width;
        covered += follow(icon, k, &l, px, py, &dice, &light, &shadow);
      }
      float *out = picture + 5 * ((long)y * size + x);
      out[0] = light.x / rays; out[1] = light.y / rays; out[2] = light.z / rays;
      out[3] = covered / rays; out[4] = shadow / rays;
    }
}
