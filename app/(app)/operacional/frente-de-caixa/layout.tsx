// Tela de venda em tela inteira (protótipo, #pdv): camada fixa por cima do menu lateral (z-40) e da barra
// de ferramentas com o sino (z-30), para nada cobrir o cabeçalho. Popups (z-50), menus (z-50) e avisos
// (z-[100]) continuam por cima dela.
export default function PDVLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[45] overflow-y-auto" style={{ backgroundColor: 'var(--color-bg-default)' }}>
      {children}
    </div>
  )
}
