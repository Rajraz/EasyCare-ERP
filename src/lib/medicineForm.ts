export function showsMedicineFrequency(medicine?: { name: string; dosageForm: string }): boolean {
  if (!medicine) return false;
  const description = (medicine.name + ' ' + medicine.dosageForm).toLowerCase();
  if (/glucose|dextrose|inject|syringe|vial|infusion|\biv\b/.test(description)) return false;
  return /tablet|tonic/.test(description);
}
