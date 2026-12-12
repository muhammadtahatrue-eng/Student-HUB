export default function Icon({ n }: { n: string }) {
  return (
    <svg className="i">
      <use href={`#${n}`} />
    </svg>
  );
}
