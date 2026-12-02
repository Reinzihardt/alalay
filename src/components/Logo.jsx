export default function Logo({ size = 36 }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src={`${import.meta.env.BASE_URL}alalay-icon-512.png`} width={size} height={size} alt="" className="rounded-lg" />
      <span className="text-xl font-extrabold tracking-tight text-white">alalay</span>
    </span>
  )
}
