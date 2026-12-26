export function SharedPcCheckbox({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="shared-pc">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <strong>공용 PC예요</strong>
        <small>체크하면 이 탭이나 창을 닫을 때 로그아웃돼요.</small>
      </span>
    </label>
  );
}
