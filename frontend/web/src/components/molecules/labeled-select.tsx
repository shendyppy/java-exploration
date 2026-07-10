import { Field } from "./field";
import { Select, type SelectOption } from "./select";

/* ---------- LabeledSelect molecule ----------
   Field (label) + Select → satu "approach" seragam. Dipakai filter Mutasi
   (Bulan, Rekening) supaya keduanya sepadan: sama-sama berlabel & sama tinggi. */
export function LabeledSelect({
  label,
  value,
  options,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      <Select value={value} options={options} onChange={onChange} placeholder={placeholder} />
    </Field>
  );
}
