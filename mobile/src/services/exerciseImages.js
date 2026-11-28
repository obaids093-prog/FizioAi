// Free Exercise DB (yuhonas/free-exercise-db) public image mappings
const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

const SLUG_TO_IMAGE = {
  'heel-slides': `${BASE}/Lying_Leg_Curls/0.jpg`,
  'quad-sets': `${BASE}/Seated_Leg_Curl/0.jpg`,
  'straight-leg-raise': `${BASE}/Flat_Bench_Lying_Leg_Raise/0.jpg`,
  'seated-knee-ext': `${BASE}/Leg_Extensions/0.jpg`,
  'pelvic-tilt': `${BASE}/Pelvic_Tilt_Into_Bridge/0.jpg`,
  'knee-to-chest': `${BASE}/Kneeling_Hip_Flexor/0.jpg`,
  'cat-cow': `${BASE}/Cat_Stretch/0.jpg`,
  'pendulum': `${BASE}/Front_Two-Dumbbell_Raise/0.jpg`,
  'wall-slides': `${BASE}/Shoulder_Press_-_With_Bands/0.jpg`,
  'chin-tuck': `${BASE}/Chin_To_Chest_Stretch/0.jpg`,
  'ankle-pumps': `${BASE}/Ankle_Circles/0.jpg`,
  'calf-stretch': `${BASE}/Standing_Gastrocnemius_Calf_Stretch/0.jpg`,
  'wrist-flexion': `${BASE}/Wrist_Circles/0.jpg`,
};

export function resolveExerciseImage(exercise) {
  if (exercise?.image_url && (exercise.image_url.startsWith('http') || exercise.image_url.startsWith('data:image/'))) {
    return exercise.image_url;
  }
  const slug = (exercise?.exercise_slug || '').toLowerCase();
  if (SLUG_TO_IMAGE[slug]) return SLUG_TO_IMAGE[slug];
  return null;
}
