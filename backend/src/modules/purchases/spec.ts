/** Convierte la ficha de la llanta usada registrada en una compra al DTO de alta. */
export function createUsedTireDtoFromSpec(spec: any) {
  return { brand: spec.brand, model: spec.model || '-', size: spec.size, construction: spec.construction || 'Radial', application: spec.application || 'Mixta', treadMm: Number(spec.treadMm) || 0, overall: spec.overall || 'Bueno', notes: spec.notes || '', photos: spec.photos || [] };
}
