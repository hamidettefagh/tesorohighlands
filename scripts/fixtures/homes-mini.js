// Tiny fake lot set for unit tests. Not real Tesoro parcels — do not use in prod.
// Loaded when TESORO_HOMES_FIXTURE=1, or injected via makeHandler({ homes }).
module.exports = {
  made: "fixture",
  base: [34.48, -118.56],
  streets: ["Test Street", "Other Court"],
  homes: Array.from({ length: 40 }, (_, i) => {
    const lat = 2000 + i * 30;
    const lon = -8000 - (i % 5) * 40;
    const id = ("0000000" + (i + 1).toString(16)).slice(-8);
    // square-ish ring in millionths-of-degree offsets from base
    const ring = [lat - 10, lon - 10, lat - 10, lon + 10, lat + 10, lon + 10, lat + 10, lon - 10];
    return [id, i % 2, lat, lon, ring];
  }),
  roads: [
    [0, 1, [2000, -8000, 3200, -8000]],
    [1, 1, [2000, -8160, 2800, -8160]],
  ],
};
