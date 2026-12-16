import { relations, sql } from "drizzle-orm";
import { index, integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { Micros } from "@/lib/micros";
import type { ExerciseMetrics } from "@/lib/units";

const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;
const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" }).default(now).notNull();
const updatedAt = () =>
  integer("updated_at", { mode: "timestamp_ms" })
    .default(now)
    .$onUpdate(() => new Date())
    .notNull();

/* ------------------------------------------------------------------ */
/* Better Auth                                                         */
/* ------------------------------------------------------------------ */

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).default(false).notNull(),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

/**
 * Un exercice de la bibliothèque perso d'un utilisateur.
 * `metrics` décrit ce qu'on mesure à chaque série et dans quelle unité
 * (reps, charge kg/lb, durée s/min, distance m/km, ou une mesure libre).
 * Les valeurs sont toujours stockées en unités de base (kg, secondes, mètres)
 * pour qu'un changement d'unité convertisse l'historique automatiquement.
 */
export const exercise = sqliteTable(
  "exercise",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    muscle: text("muscle").notNull().default("autre"),
    metrics: text("metrics", { mode: "json" }).$type<ExerciseMetrics>().notNull(),
    defaultRestSec: integer("default_rest_sec").notNull().default(90),
    notes: text("notes"),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("exercise_user_idx").on(t.userId)],
);

/** Un programme = une séance type (ex. « Push », « Jambes », « Full body A »). */
export const program = sqliteTable(
  "program",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("program_user_idx").on(t.userId)],
);

export const programExercise = sqliteTable(
  "program_exercise",
  {
    id: id(),
    programId: text("program_id")
      .notNull()
      .references(() => program.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id")
      .notNull()
      .references(() => exercise.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    sets: integer("sets").notNull().default(3),
    targetReps: integer("target_reps"),
    targetWeight: real("target_weight"), // kg
    targetDuration: integer("target_duration"), // secondes
    targetDistance: real("target_distance"), // mètres
    targetCustom: real("target_custom"),
    restSec: integer("rest_sec"),
    notes: text("notes"),
  },
  (t) => [index("program_exercise_program_idx").on(t.programId)],
);

/** Une séance réalisée (ou en cours si endedAt est null). */
export const workout = sqliteTable(
  "workout",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    programId: text("program_id").references(() => program.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
    endedAt: integer("ended_at", { mode: "timestamp_ms" }),
    notes: text("notes"),
    rating: integer("rating"), // ressenti 1-5
    createdAt: createdAt(),
  },
  (t) => [index("workout_user_started_idx").on(t.userId, t.startedAt)],
);

export const workoutExercise = sqliteTable(
  "workout_exercise",
  {
    id: id(),
    workoutId: text("workout_id")
      .notNull()
      .references(() => workout.id, { onDelete: "cascade" }),
    exerciseId: text("exercise_id")
      .notNull()
      .references(() => exercise.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    restSec: integer("rest_sec"),
    notes: text("notes"),
  },
  (t) => [
    index("workout_exercise_workout_idx").on(t.workoutId),
    index("workout_exercise_exercise_idx").on(t.exerciseId),
  ],
);

export const workoutSet = sqliteTable(
  "workout_set",
  {
    id: id(),
    workoutExerciseId: text("workout_exercise_id")
      .notNull()
      .references(() => workoutExercise.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    reps: integer("reps"),
    weight: real("weight"), // kg
    duration: integer("duration"), // secondes
    distance: real("distance"), // mètres
    custom: real("custom"),
    // valeurs prévues (programme) affichées en placeholder
    targetReps: integer("target_reps"),
    targetWeight: real("target_weight"),
    targetDuration: integer("target_duration"),
    targetDistance: real("target_distance"),
    targetCustom: real("target_custom"),
    done: integer("done", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [index("workout_set_we_idx").on(t.workoutExerciseId)],
);

/* ------------------------------------------------------------------ */
/* Nutrition                                                           */
/* ------------------------------------------------------------------ */

/**
 * Un aliment de la bibliothèque perso (équivalent des exos).
 * Valeurs nutritionnelles pour 100 g (ou 100 ml si unit = "ml").
 * Une portion optionnelle permet de saisir « 2 tranches » au lieu de grammes.
 */
export const food = sqliteTable(
  "food",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    brand: text("brand"),
    barcode: text("barcode"),
    unit: text("unit", { enum: ["g", "ml"] }).notNull().default("g"),
    kcal: real("kcal").notNull().default(0),
    protein: real("protein").notNull().default(0),
    carbs: real("carbs").notNull().default(0),
    fat: real("fat").notNull().default(0),
    fiber: real("fiber"),
    sugars: real("sugars"),
    salt: real("salt"),
    /** vitamines, minéraux… pour 100 g / ml, dans l'unité de chaque nutriment (voir lib/micros) */
    micros: text("micros", { mode: "json" }).$type<Micros>(),
    /** taille d'une portion, dans l'unité de base (g / ml) */
    servingSize: real("serving_size"),
    servingLabel: text("serving_label"),
    imageUrl: text("image_url"),
    source: text("source", { enum: ["manual", "off"] }).notNull().default("manual"),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("food_user_idx").on(t.userId), index("food_barcode_idx").on(t.userId, t.barcode)],
);

/** Un repas type (équivalent des programmes) : « Petit-déj classique », « Post-training »… */
export const meal = sqliteTable(
  "meal",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("meal_user_idx").on(t.userId)],
);

export const mealFood = sqliteTable(
  "meal_food",
  {
    id: id(),
    mealId: text("meal_id")
      .notNull()
      .references(() => meal.id, { onDelete: "cascade" }),
    foodId: text("food_id")
      .notNull()
      .references(() => food.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    /** quantité dans l'unité de base de l'aliment (g / ml) */
    quantity: real("quantity").notNull(),
    /** unité d'affichage choisie : base (g/ml) ou portion */
    inPortions: integer("in_portions", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [index("meal_food_meal_idx").on(t.mealId)],
);

export const MEAL_SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

/** Ce qui a été mangé (équivalent des séances) : une ligne par aliment, rangée par jour et par repas. */
export const foodLog = sqliteTable(
  "food_log",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** jour (heure de Paris) au format YYYY-MM-DD */
    day: text("day").notNull(),
    slot: text("slot", { enum: MEAL_SLOTS }).notNull(),
    foodId: text("food_id")
      .notNull()
      .references(() => food.id, { onDelete: "cascade" }),
    quantity: real("quantity").notNull(),
    inPortions: integer("in_portions", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("food_log_user_day_idx").on(t.userId, t.day)],
);

/** Résultat du calculateur TDEE + objectifs du jour. */
export const nutritionProfile = sqliteTable("nutrition_profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  sex: text("sex", { enum: ["male", "female"] }).notNull(),
  birthYear: integer("birth_year").notNull(),
  heightCm: real("height_cm").notNull(),
  weightKg: real("weight_kg").notNull(),
  bodyFat: real("body_fat"),
  activity: real("activity").notNull(),
  /** variation de poids visée en kg / semaine (négatif = perte) */
  weeklyChange: real("weekly_change").notNull().default(0),
  proteinPerKg: real("protein_per_kg").notNull().default(2),
  fatPct: real("fat_pct").notNull().default(25),
  bmr: real("bmr").notNull(),
  tdee: real("tdee").notNull(),
  targetKcal: real("target_kcal").notNull(),
  targetProtein: real("target_protein").notNull(),
  targetCarbs: real("target_carbs").notNull(),
  targetFat: real("target_fat").notNull(),
  updatedAt: updatedAt(),
});

/** Pesées (une par jour). */
export const bodyWeight = sqliteTable(
  "body_weight",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    weightKg: real("weight_kg").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const userRelations = relations(user, ({ many }) => ({
  exercises: many(exercise),
  programs: many(program),
  workouts: many(workout),
  foods: many(food),
  meals: many(meal),
}));

export const foodRelations = relations(food, ({ one }) => ({
  user: one(user, { fields: [food.userId], references: [user.id] }),
}));

export const mealRelations = relations(meal, ({ one, many }) => ({
  user: one(user, { fields: [meal.userId], references: [user.id] }),
  items: many(mealFood),
}));

export const mealFoodRelations = relations(mealFood, ({ one }) => ({
  meal: one(meal, { fields: [mealFood.mealId], references: [meal.id] }),
  food: one(food, { fields: [mealFood.foodId], references: [food.id] }),
}));

export const foodLogRelations = relations(foodLog, ({ one }) => ({
  food: one(food, { fields: [foodLog.foodId], references: [food.id] }),
}));

export const exerciseRelations = relations(exercise, ({ one }) => ({
  user: one(user, { fields: [exercise.userId], references: [user.id] }),
}));

export const programRelations = relations(program, ({ one, many }) => ({
  user: one(user, { fields: [program.userId], references: [user.id] }),
  items: many(programExercise),
}));

export const programExerciseRelations = relations(programExercise, ({ one }) => ({
  program: one(program, { fields: [programExercise.programId], references: [program.id] }),
  exercise: one(exercise, { fields: [programExercise.exerciseId], references: [exercise.id] }),
}));

export const workoutRelations = relations(workout, ({ one, many }) => ({
  user: one(user, { fields: [workout.userId], references: [user.id] }),
  program: one(program, { fields: [workout.programId], references: [program.id] }),
  exercises: many(workoutExercise),
}));

export const workoutExerciseRelations = relations(workoutExercise, ({ one, many }) => ({
  workout: one(workout, { fields: [workoutExercise.workoutId], references: [workout.id] }),
  exercise: one(exercise, { fields: [workoutExercise.exerciseId], references: [exercise.id] }),
  sets: many(workoutSet),
}));

export const workoutSetRelations = relations(workoutSet, ({ one }) => ({
  workoutExercise: one(workoutExercise, {
    fields: [workoutSet.workoutExerciseId],
    references: [workoutExercise.id],
  }),
}));
