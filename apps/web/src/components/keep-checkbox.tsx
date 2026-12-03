/** The "keep what this replaces" choice, shared by every way of fitting a part. */
export function KeepReplacedCheckbox({
  checked,
  onChange,
  name,
}: {
  /** Leave out, with `name`, to let a form read the value on submit. */
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  name?: string;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3 self-start text-[0.9375rem]">
      <input
        type="checkbox"
        name={name}
        className="size-5 shrink-0 accent-(--color-secondary)"
        {...(checked === undefined ? {} : { checked })}
        onChange={(event) => {
          onChange?.(event.target.checked);
        }}
      />
      Keep the part it replaces in the parts bin
    </label>
  );
}
