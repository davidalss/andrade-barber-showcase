export interface SelectableService {
  id: string;
  slug?: string;
  name: string;
}

function findBySlug(services: SelectableService[], slug: string) {
  return services.find((s) => s.slug === slug);
}

/**
 * Gerencia selecao inteligente de servicos evitando duplicidade entre itens avulsos e combos:
 * - Corte Masculino + Barba Completa => Corte + Barba
 * - (Corte + Barba) + Sobrancelha => Corte + Barba + Sobrancelha
 * - Selecionar um combo remove os itens individuais ja inclusos nele
 */
export function toggleSmartServiceSelection(
  currentIds: string[],
  clickedId: string,
  allServices: SelectableService[]
): { ids: string[]; notice: string | null } {
  const clicked = allServices.find((s) => s.id === clickedId);
  if (!clicked) return { ids: currentIds, notice: null };

  const corte = findBySlug(allServices, "corte-masculino");
  const barba = findBySlug(allServices, "barba-completa");
  const sobrancelha = findBySlug(allServices, "sobrancelha-navalha");
  const corteBarba = findBySlug(allServices, "corte-mais-barba");
  const fullCombo = findBySlug(allServices, "corte-barba-sobrancelha");

  const isSelected = currentIds.includes(clickedId);

  // Desselecionar (mantendo ao menos 1 servico)
  if (isSelected) {
    if (currentIds.length <= 1) {
      return { ids: currentIds, notice: null };
    }
    return {
      ids: currentIds.filter((id) => id !== clickedId),
      notice: null,
    };
  }

  let next = [...currentIds, clickedId];

  // Se clicou em Corte+Barba, remove Corte e Barba avulsos (e combo full)
  if (corteBarba && clickedId === corteBarba.id) {
    next = next.filter(
      (id) =>
        id !== corte?.id && id !== barba?.id && id !== fullCombo?.id
    );
  }

  // Se clicou no Combo Full, remove itens avulsos e Corte+Barba
  if (fullCombo && clickedId === fullCombo.id) {
    next = next.filter(
      (id) =>
        id !== corte?.id &&
        id !== barba?.id &&
        id !== sobrancelha?.id &&
        id !== corteBarba?.id
    );
  }

  // Se clicou em Corte ou Barba quando um combo ja esta selecionado, substitui pelo item ou mantem sem duplicar
  if (
    (corte && clickedId === corte.id) ||
    (barba && clickedId === barba.id)
  ) {
    if (
      (corteBarba && currentIds.includes(corteBarba.id)) ||
      (fullCombo && currentIds.includes(fullCombo.id))
    ) {
      return {
        ids: currentIds,
        notice: "Este serviço já está incluso no combo selecionado.",
      };
    }
  }

  if (sobrancelha && clickedId === sobrancelha.id) {
    if (fullCombo && currentIds.includes(fullCombo.id)) {
      return {
        ids: currentIds,
        notice: "Sobrancelha já está inclusa no combo completo.",
      };
    }
  }

  // Auto-merge: Corte Masculino + Barba Completa -> Corte + Barba
  if (
    corte &&
    barba &&
    corteBarba &&
    next.includes(corte.id) &&
    next.includes(barba.id)
  ) {
    next = next.filter((id) => id !== corte.id && id !== barba.id);
    if (!next.includes(corteBarba.id)) next.push(corteBarba.id);

    // Se tambem tiver sobrancelha, promove direto pro combo completo
    if (sobrancelha && fullCombo && next.includes(sobrancelha.id)) {
      next = next.filter(
        (id) => id !== corteBarba.id && id !== sobrancelha.id
      );
      next.push(fullCombo.id);
      return {
        ids: next,
        notice: `Combo automático aplicado: ${fullCombo.name}!`,
      };
    }

    return {
      ids: next,
      notice: `Combo automático aplicado: ${corteBarba.name}!`,
    };
  }

  // Auto-merge: (Corte + Barba) + Sobrancelha -> Corte + Barba + Sobrancelha
  if (
    corteBarba &&
    sobrancelha &&
    fullCombo &&
    next.includes(corteBarba.id) &&
    next.includes(sobrancelha.id)
  ) {
    next = next.filter(
      (id) => id !== corteBarba.id && id !== sobrancelha.id
    );
    if (!next.includes(fullCombo.id)) next.push(fullCombo.id);
    return {
      ids: next,
      notice: `Combo automático aplicado: ${fullCombo.name}!`,
    };
  }

  return { ids: next, notice: null };
}
