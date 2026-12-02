/** Result a server action hands back to its form. */
export interface FormState {
  status: "idle" | "success" | "error";
  message: string | null;
  fieldErrors: Partial<Record<string, string>>;
}

export const initialFormState: FormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};
