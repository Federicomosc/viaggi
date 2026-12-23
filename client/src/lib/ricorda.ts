// Scrive in localStorage una cosa di cui si può fare a meno (l'ultimo viaggio, una vista). Con la memoria piena, o negata, l'app deve andare avanti: false = non scritto
export function ricorda(chiave: string, valore: string) {
  try {
    localStorage.setItem(chiave, valore);
    return true;
  } catch {
    return false;
  }
}
