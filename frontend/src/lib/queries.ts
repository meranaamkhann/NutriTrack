import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { addDays, todayString } from "./dates";
import type {
  UsualFood,
  AccountInfo,
  AiParsedItem,
  DailyProgress,
  Diary,
  DiaryEntry,
  Food,
  GoalHistoryEntry,
  GoalPreview,
  MealType,
  Profile,
  Recipe,
  RecipeDetail,
  SessionInfo,
  Weight
} from "./types";

export const qk = {
  profile: ["profile"] as const,
  account: ["account"] as const,
  sessions: ["sessions"] as const,
  currentGoal: ["goals", "current"] as const,
  goalHistory: ["goals", "history"] as const,
  diary: (date: string) => ["diary", date] as const,
  foods: (q: string) => ["foods", q] as const,
  recentFoods: ["foods", "recent"] as const,
  recipes: ["recipes"] as const,
  recipe: (id: string) => ["recipes", id] as const,
  weights: ["weights"] as const,
  progress: (from: string, to: string) => ["progress", from, to] as const,
  water: (date: string) => ["water", date] as const,
  adminFoods: (status: string, q: string, offset: number) => ["admin", "foods", status, q, offset] as const
};

// ---- queries ---------------------------------------------------------

export const useProfile = () => useQuery({ queryKey: qk.profile, queryFn: () => api.get<Profile>("/users/me") });
export const useAccount = () => useQuery({ queryKey: qk.account, queryFn: () => api.get<AccountInfo>("/account/me") });
export const useSessions = () =>
  useQuery({ queryKey: qk.sessions, queryFn: () => api.get<SessionInfo[]>("/account/sessions"), staleTime: 0 });
export const useCurrentGoal = () =>
  useQuery({ queryKey: qk.currentGoal, queryFn: () => api.get<GoalHistoryEntry | null>("/users/me/goals/current") });
export const useGoalHistory = () =>
  useQuery({ queryKey: qk.goalHistory, queryFn: () => api.get<GoalHistoryEntry[]>("/users/me/goals/history") });
export const useDiary = (date: string) =>
  useQuery({ queryKey: qk.diary(date), queryFn: () => api.get<Diary>("/diary", { date }) });
export const useFoodSearch = (q: string) =>
  useQuery({ queryKey: qk.foods(q), queryFn: () => api.get<Food[]>("/foods", { q: q || undefined, limit: q ? 8 : 50 }), staleTime: 60_000 });
export const useRecentFoods = () => useQuery({ queryKey: qk.recentFoods, queryFn: () => api.get<Food[]>("/foods/recent") });
export const useRecipes = () => useQuery({ queryKey: qk.recipes, queryFn: () => api.get<Recipe[]>("/recipes") });
export const useRecipe = (id: string | undefined) =>
  useQuery({ queryKey: qk.recipe(id ?? ""), queryFn: () => api.get<RecipeDetail>(`/recipes/${id}`), enabled: Boolean(id) });
export const useWeights = () => useQuery({ queryKey: qk.weights, queryFn: () => api.get<Weight[]>("/weights", { limit: 60 }) });
export const useProgress = (from: string, to: string, enabled = true) =>
  useQuery({ queryKey: qk.progress(from, to), queryFn: () => api.get<DailyProgress>("/progress", { from, to }), enabled });

// ---- diary mutations -------------------------------------------------

function useInvalidateDiary() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["diary"] });
    qc.invalidateQueries({ queryKey: ["foods", "usual"] });
    qc.invalidateQueries({ queryKey: ["progress"] });
    qc.invalidateQueries({ queryKey: qk.recentFoods });
  };
}

export function useAddFoodLog() {
  const done = useInvalidateDiary();
  return useMutation({
    mutationFn: (input: {
      foodId: string;
      quantity: number;
      meal: MealType;
      loggedAt: string;
      loggedDate: string;
      idempotencyKey: string;
    }) => api.post("/logs", input),
    onSuccess: done
  });
}

export function useLogRecipe(recipeId: string) {
  const done = useInvalidateDiary();
  return useMutation({
    mutationFn: (input: { servingsConsumed: number; meal: MealType; loggedAt: string; loggedDate: string }) =>
      api.post(`/recipes/${recipeId}/log`, input),
    onSuccess: done
  });
}

export function useUpdateEntry() {
  const done = useInvalidateDiary();
  return useMutation({
    mutationFn: ({ entry, amount }: { entry: DiaryEntry; amount: number }) =>
      entry.kind === "FOOD"
        ? api.put(`/logs/${entry.id}`, { quantity: amount })
        : api.put(`/diary/recipe-logs/${entry.id}`, { servingsConsumed: amount }),
    onSuccess: done
  });
}

export function useDeleteEntry() {
  const done = useInvalidateDiary();
  return useMutation({
    mutationFn: (entry: DiaryEntry) =>
      entry.kind === "FOOD" ? api.delete(`/logs/${entry.id}`) : api.delete(`/diary/recipe-logs/${entry.id}`),
    onSuccess: done
  });
}

export function useAcceptAiParse(requestId: string) {
  const done = useInvalidateDiary();
  return useMutation({
    mutationFn: (items: unknown[]) => api.post(`/ai/parse/${requestId}/accept`, { items }),
    onSuccess: done
  });
}

export const useAiParse = () =>
  useMutation({
    mutationFn: (rawText: string) => api.post<{ requestId: string; items: AiParsedItem[] }>("/ai/parse", { rawText })
  });

// ---- profile & targets -----------------------------------------------

export interface ProfileUpdateInput {
  displayName?: string | null;
  dateOfBirth?: string;
  sexForCalc?: Profile["sexForCalc"];
  heightCm?: number;
  activityLevel?: Profile["activityLevel"];
  goal?: Profile["goal"];
  timezone?: string;
  unitPref?: Profile["unitPref"];
  targetWeightKg?: number | null;
}

export interface SetupInput {
  displayName?: string | null;
  dateOfBirth: string;
  sexForCalc: "MALE" | "FEMALE";
  heightCm: number;
  weightKg: number;
  activityLevel: Profile["activityLevel"];
  goal: Profile["goal"];
  targetWeightKg?: number | null;
  unitPref: Profile["unitPref"];
  timezone: string;
}

function useInvalidateTargets() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["goals"] });
    qc.invalidateQueries({ queryKey: ["diary"] });
    qc.invalidateQueries({ queryKey: ["progress"] });
  };
}

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfileUpdateInput) => api.put<Profile>("/users/me", patch),
    onSuccess: (data) => qc.setQueryData(qk.profile, data)
  });
}

export function useRecalculateGoals() {
  const done = useInvalidateTargets();
  return useMutation({ mutationFn: () => api.post<GoalHistoryEntry>("/users/me/goals/recalculate"), onSuccess: done });
}

export function usePreviewGoals() {
  return useMutation({ mutationFn: (input: SetupInput) => api.post<GoalPreview>("/users/me/goals/preview", input) });
}

export function useCompleteSetup() {
  const qc = useQueryClient();
  const done = useInvalidateTargets();
  return useMutation({
    mutationFn: (input: SetupInput) => api.post<{ profile: Profile; goal: GoalHistoryEntry }>("/users/me/setup", input),
    onSuccess: (data) => {
      qc.setQueryData(qk.profile, data.profile);
      qc.invalidateQueries({ queryKey: qk.weights });
      done();
    }
  });
}

export function useSetManualGoal() {
  const done = useInvalidateTargets();
  return useMutation({
    mutationFn: (input: { calorieTarget: number; proteinG?: number; carbG?: number; fatG?: number }) =>
      api.post<GoalHistoryEntry>("/users/me/goals/manual", input),
    onSuccess: done
  });
}

// ---- foods, recipes, weight ------------------------------------------

export function useCreateFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.post<Food>("/foods", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["foods"] })
  });
}

export function useUpdateFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & Record<string, unknown>) => api.put<Food>(`/foods/${id}`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["foods"] });
      // Recipe totals are computed from the foods inside them.
      qc.invalidateQueries({ queryKey: qk.recipes });
    }
  });
}

export function useDeleteFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/foods/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["foods"] })
  });
}

export function useCreateRecipe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.post<Recipe>("/recipes", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.recipes })
  });
}

export function useUpdateRecipe(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.put<Recipe>(`/recipes/${id}`, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.recipes });
      qc.invalidateQueries({ queryKey: qk.recipe(id) });
    }
  });
}

export function useDeleteRecipe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/recipes/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.recipes })
  });
}

export function useUpsertWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { weightKg: number; recordedAt: string }) => api.post<Weight>("/weights", input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.weights })
  });
}

export function useDeleteWeight() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/weights/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.weights })
  });
}

// ---- account security ------------------------------------------------

export const useChangePassword = () =>
  useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) => api.post("/account/change-password", input)
  });

export function useChangeEmail() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { newEmail: string; password: string }) => api.post<AccountInfo>("/account/change-email", input),
    onSuccess: (data) => qc.setQueryData(qk.account, data)
  });
}

export function useRevokeSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/account/sessions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sessions })
  });
}

export function useRevokeOtherSessions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/account/sessions/revoke-others"),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sessions })
  });
}

// ---- water -----------------------------------------------------------

export const useWater = (date: string) =>
  useQuery({ queryKey: qk.water(date), queryFn: () => api.get<{ date: string; ml: number }>("/water", { date }) });

export function useSetWater(date: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ml: number) => api.put<{ date: string; ml: number }>("/water", { date, ml }),
    // Show the new total at once; roll back if the server refuses it.
    onMutate: async (ml) => {
      await qc.cancelQueries({ queryKey: qk.water(date) });
      const previous = qc.getQueryData(qk.water(date));
      qc.setQueryData(qk.water(date), { date, ml });
      return { previous };
    },
    onError: (_err, _ml, ctx) => qc.setQueryData(qk.water(date), ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.water(date) })
  });
}

// ---- copy a day ------------------------------------------------------

export function useCopyDay() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { fromDate: string; toDate: string; meal?: MealType }) =>
      api.post<{ copied: number; available: number }>("/logs/copy", input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["diary"] });
      qc.invalidateQueries({ queryKey: ["progress"] });
      qc.invalidateQueries({ queryKey: ["foods", "recent"] });
    }
  });
}

// ---- barcode ---------------------------------------------------------

export const lookUpBarcode = (code: string) => api.get<Food>(`/foods/barcode/${encodeURIComponent(code)}`);

// ---- admin -----------------------------------------------------------

export interface AdminFoodPage {
  items: Food[];
  hasMore: boolean;
}

export const useAdminFoods = (status: string, q: string, offset: number, enabled: boolean) =>
  useQuery({
    queryKey: qk.adminFoods(status, q, offset),
    enabled,
    queryFn: () => api.get<AdminFoodPage>("/admin/foods", { ...(status ? { status } : {}), ...(q ? { q } : {}), limit: 30, offset })
  });

export function useVerifyFood() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: "VERIFIED" | "FLAGGED" | "UNVERIFIED" }) =>
      api.put<Food>(`/admin/foods/${id}/verify`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "foods"] })
  });
}

// ---- habits: usual foods, quick calories, undo -----------------------

export const useUsualFoods = (meal: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK", enabled = true) =>
  useQuery({ queryKey: ["foods", "usual", meal] as const, enabled, queryFn: () => api.get<UsualFood[]>("/foods/usual", { meal }) });

export function useQuickCalories() {
  const done = useInvalidateDiary();
  return useMutation({
    mutationFn: (input: {
      name?: string;
      calories: number;
      proteinG?: number;
      carbG?: number;
      fatG?: number;
      meal: MealType;
      loggedAt: string;
      loggedDate: string;
    }) => api.post<{ id: string }>("/logs/quick", input),
    onSuccess: done
  });
}

// Takes back an entry that was just added (the "Undo" on a one-tap log).
export function useUndoLog() {
  const done = useInvalidateDiary();
  return useMutation({ mutationFn: (logId: string) => api.delete(`/logs/${logId}`), onSuccess: done });
}

// Days with something logged over the last 60 days, for the streak.
export function useLoggedDays() {
  const today = todayString();
  const q = useProgress(addDays(today, -59), today);
  const logged = new Set((q.data?.days ?? []).filter((d) => d.totals.calories > 0).map((d) => d.date));
  return { logged, today, ready: q.isSuccess };
}
