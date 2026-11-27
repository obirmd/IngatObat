export function MedicineCard({
  name,
  dosage,
  schedule,
}: {
  name: string
  dosage: string
  schedule: string
}) {
  return (
    <div className="border rounded-lg p-4 shadow-sm bg-white">
      <h3 className="font-semibold">{name}</h3>
      <p className="text-sm text-gray-600">{dosage}</p>
      <p className="text-xs text-gray-400">{schedule}</p>
    </div>
  )
}
