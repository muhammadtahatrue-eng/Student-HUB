export const getSubjectDotColor = (subject: string): string => {
  const normalized = (subject || '').trim().toLowerCase();
  if (normalized.includes('computer') || normalized.includes('software') || normalized.includes('engineering')) {
    return '#38E1F2';
  }
  if (normalized.includes('math') || normalized.includes('calculus') || normalized.includes('algebra') || normalized.includes('economics') || normalized.includes('business')) {
    return '#F5B544';
  }
  if (normalized.includes('data') || normalized.includes('ai') || normalized.includes('artificial') || normalized.includes('physics') || normalized.includes('chemistry') || normalized.includes('biology')) {
    return '#A78BFA';
  }
  return '#8C9BB3';
};
