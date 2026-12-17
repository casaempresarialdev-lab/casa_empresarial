'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useAppStore } from '@/store'
import { cn } from '@/lib/utils'
import { UserMenu } from './user-menu'
import { SidebarClock } from './sidebar-clock'
import { Icon, type IconName } from '@/components/ui/icon'
import { VISAO_GERAL, modulosDoMenu, type Permissoes } from '@/lib/acesso/catalogo'
import { reordenarPaginasAction } from '@/app/(app)/paginas/actions'
import { ModalNovaPagina } from './modal-nova-pagina'
import type { GrupoMenu, TipoPagina } from '@/lib/menu-customizado/types'

const GRUPOS_VALIDOS = new Set<string>(['admin', 'financeiro', 'pessoas', 'operacional', 'marketing'])

type NavChild = { label: string; href: string; paginaId?: string }
type NavLeaf  = { label: string; href: string; icon: IconName; dashboard?: never; children?: never }
/** dashboard: clicar no nome da área leva ao dashboard dela; a seta abre/fecha o submenu */
type NavGroup = { label: string; href?: never; icon: IconName; dashboard?: string; children: NavChild[]; grupoKey?: GrupoMenu }
type NavItem  = NavLeaf | NavGroup

type PaginasPorGrupo = Record<GrupoMenu, { id: string; nome: string; tipo: TipoPagina }[]>

// Menu a partir do catálogo de permissões: só o que o perfil de acesso libera, + páginas customizadas por grupo
function montarNav(permissoes: Permissoes, paginasCustomizadas?: PaginasPorGrupo): NavItem[] {
  return modulosDoMenu(permissoes).map((m): NavItem => {
    if (m.key === 'visao-geral') return { label: m.label, href: VISAO_GERAL, icon: m.icon }
    const grupoKey = GRUPOS_VALIDOS.has(m.key) ? (m.key as GrupoMenu) : undefined
    const paginas = grupoKey ? paginasCustomizadas?.[grupoKey] ?? [] : []
    return {
      label: m.label,
      icon: m.icon,
      dashboard: m.itens.find((i) => i.dashboard)?.href,
      grupoKey,
      children: [
        ...m.itens.filter((i) => !i.dashboard).map(({ label, href }) => ({ label, href })),
        ...paginas.map((p) => ({ label: p.nome, href: `/paginas/${p.id}`, paginaId: p.id })),
      ],
    }
  })
}

const COLABORADOR_NAV_ITEMS: NavItem[] = [
  { label: 'Visão geral', href: VISAO_GERAL, icon: 'grid' },
  {
    label: 'Pessoas',
    icon: 'users',
    children: [
      { label: 'Meu ponto',            href: '/meu-ponto' },
      { label: 'Escala de Trabalho',   href: '/pessoas/escala-de-trabalho' },
      { label: 'Meu holerite',         href: '/meu-holerite' },
      { label: 'Minhas férias',        href: '/minhas-ferias' },
      { label: 'Minha saúde e segurança', href: '/minha-saude' },
      { label: 'Benefícios',           href: '/pessoas/beneficios' },
    ],
  },
]

function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

interface SidebarProps {
  /** Logos da empresa (Configurações); sem elas, usa as da Casa Empresarial */
  logoUrl?: string | null
  logoReduzidaUrl?: string | null
  role?: string | null
  myEmployeeId?: string | null
  userName?: string
  userEmail?: string | null
  userAvatar?: string | null
  companies?: { id: string; razao_social: string; role?: string }[]
  /** Perfil de acesso na empresa ativa: nome e itens liberados (null = tudo) */
  perfilNome?: string | null
  permissoes?: Permissoes
  /** Atalhos do colaborador (Bater ponto, Meu ponto…), com as regras dos lançadores da Visão geral */
  atalhos?: { label: string; href: string; icon: IconName }[]
  /** Quem tem as áreas e também o "Sou colaborador" escolheu ver o menu de colaborador */
  modoColaborador?: boolean
  /** Páginas customizadas (menu lateral — construtor) por grupo, já ordenadas */
  paginasCustomizadas?: PaginasPorGrupo
  /** Empresa ativa — necessário para criar/reordenar páginas customizadas */
  companyId?: string | null
}

export function Sidebar({ logoUrl, logoReduzidaUrl, role, myEmployeeId, userName, userEmail, userAvatar, companies, perfilNome = null, permissoes = null, atalhos = [], modoColaborador = false, paginasCustomizadas, companyId = null }: SidebarProps) {
  const expanded = useAppStore((s) => s.sidebarExpanded)
  const toggleSidebar = useAppStore((s) => s.toggleSidebar)
  const setSidebarExpanded = useAppStore((s) => s.setSidebarExpanded)
  const mobileSidebarOpen = useAppStore((s) => s.mobileSidebarOpen)
  const setMobileSidebarOpen = useAppStore((s) => s.setMobileSidebarOpen)
  const pathname = usePathname()
  const router = useRouter()

  const isColaborador = role === 'colaborador'
  // Colaborador: o que já está nos Atalhos sai do grupo Pessoas, para não repetir
  const hrefsAtalhos = new Set(atalhos.map((a) => a.href))
  const colaboradorItens = COLABORADOR_NAV_ITEMS.map((item) =>
    item.children ? { ...item, children: item.children.filter((c) => !hrefsAtalhos.has(c.href)) } : item,
  )
  const navGestao = isColaborador ? [] : montarNav(permissoes, paginasCustomizadas)
  // Acesso duplo: usa as áreas (gestão) e também o "Sou colaborador". Os dois menus não se misturam:
  // pela foto, a pessoa troca para o menu de colaborador e volta para a gestão.
  const acessoDuplo = !isColaborador && atalhos.length > 0 && navGestao.some((i) => i.children)
  const comoColaborador = acessoDuplo && modoColaborador
  const navItems: NavItem[] = isColaborador
    ? [
        ...colaboradorItens,
        ...(myEmployeeId ? [{ label: 'Meus Dados', href: `/pessoas/funcionarios/${myEmployeeId}`, icon: 'user' } as NavLeaf] : []),
      ]
    : comoColaborador ? [] : navGestao
  // Na gestão, quem tem acesso duplo não vê a seção "Sou colaborador" (fica no modo de colaborador)
  const atalhosNoMenu = acessoDuplo && !comoColaborador ? [] : atalhos
  const areaCount = navItems.filter((i) => i.children).length

  // Grupos abertos — o grupo da rota atual abre automaticamente
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set())
  useEffect(() => {
    const active = navItems.find((i) => i.dashboard === pathname || i.children?.some((c) => pathname.startsWith(c.href)))
    if (active) setOpenGroups((prev) => (prev.has(active.label) ? prev : new Set(prev).add(active.label)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  function toggleGroup(label: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  // Páginas customizadas: criar (modal) e reordenar (arrastar e soltar, só entre elas)
  const [novaPaginaGrupo, setNovaPaginaGrupo] = useState<GrupoMenu | null>(null)
  const [arrastandoPagina, setArrastandoPagina] = useState<string | null>(null)

  function reordenarPagina(grupoKey: GrupoMenu, children: NavChild[], arrastadaId: string, alvoId: string) {
    if (!companyId || arrastadaId === alvoId) return
    const ids = children.filter((c) => c.paginaId).map((c) => c.paginaId!)
    const from = ids.indexOf(arrastadaId)
    const to = ids.indexOf(alvoId)
    if (from === -1 || to === -1) return
    const reordenado = [...ids]
    reordenado.splice(from, 1)
    reordenado.splice(to, 0, arrastadaId)
    reordenarPaginasAction(companyId, grupoKey, reordenado).then(() => router.refresh())
  }

  // Busca — Ctrl/Cmd+K foca o campo
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSidebarExpanded(true)
        setMobileSidebarOpen(true)
        setTimeout(() => searchRef.current?.focus(), 0)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [setSidebarExpanded, setMobileSidebarOpen])

  const results = query.trim()
    ? [
        ...atalhosNoMenu.map((a) => ({ label: a.label, href: a.href, group: 'Sou colaborador' as string | null })),
        ...navItems.flatMap((item) =>
          item.children
            ? [
                ...(item.dashboard ? [{ label: `Dashboard ${item.label}`, href: item.dashboard, group: item.label }] : []),
                ...item.children.map((c) => ({ ...c, group: item.label })),
              ]
            : [{ label: item.label, href: item.href, group: null as string | null }],
        ),
      ].filter((r) => normalize(r.label).includes(normalize(query.trim())))
    : null

  function closeMobile() {
    setMobileSidebarOpen(false)
  }

  /** Troca entre a gestão e o menu de colaborador (fica guardado num cookie por um ano) */
  function alternarModo(colaborador: boolean) {
    document.cookie = colaborador
      ? 'modo_colaborador=1; path=/; max-age=31536000; SameSite=Lax'
      : 'modo_colaborador=; path=/; max-age=0; SameSite=Lax'
    closeMobile()
    router.push(colaborador ? '/sou-colaborador' : '/dashboard')
    router.refresh()
  }

  function navigateTo(href: string) {
    setQuery('')
    closeMobile()
    router.push(href)
  }

  // Botão "<": no mobile fecha o menu, no desktop recolhe/expande
  function handleToggle() {
    if (window.matchMedia('(min-width: 768px)').matches) toggleSidebar()
    else closeMobile()
  }

  const hideWhenCollapsed = !expanded && 'md:hidden'

  // Item simples do menu (Visão geral, Meus Dados, Atalhos): ícone + nome
  function itemSimples({ label, href, icon }: { label: string; href: string; icon: IconName }, ativo: boolean) {
    return (
      <Link
        key={href}
        href={href}
        onClick={closeMobile}
        className={cn(
          'flex items-center gap-3 px-3 h-11 rounded-xl mb-1 text-[15px] transition-colors',
          !expanded && 'md:justify-center md:px-0',
          ativo ? 'font-bold' : 'font-semibold hover:bg-gray-50',
        )}
        style={{
          fontFamily: 'Manrope',
          ...(ativo
            ? { backgroundColor: 'var(--color-primary-dark)', color: '#FFFFFF' }
            : { color: 'var(--color-sidebar-text)' }),
        }}
        title={!expanded ? label : undefined}
      >
        <Icon name={icon} />
        <span className={cn('truncate', hideWhenCollapsed)}>{label}</span>
      </Link>
    )
  }

  // Título de seção do menu (SUA CASA, ATALHOS); retraído, vira só um traço
  function tituloSecao(titulo: string, extra?: string, primeira = false) {
    return (
      <>
        <div
          className={cn('flex items-center justify-between px-1 mb-2 text-[11px] font-semibold tracking-wider', !primeira && 'mt-4', hideWhenCollapsed)}
          style={{ color: 'var(--color-sidebar-text)' }}
        >
          <span>{titulo}</span>
          {extra && <span>{extra}</span>}
        </div>
        {!primeira && (
          <div className={cn('hidden mx-2 my-3 border-t', !expanded && 'md:block')} style={{ borderColor: 'var(--color-bg-surface)' }} />
        )}
      </>
    )
  }

  return (
    <>
      {/* Abrir menu — mobile apenas */}
      {!mobileSidebarOpen && (
        <button
          className="md:hidden fixed top-3 left-3 z-30 p-2 rounded-xl border bg-white shadow-sm cursor-pointer"
          onClick={() => setMobileSidebarOpen(true)}
          aria-label="Abrir menu"
          style={{ color: 'var(--color-sidebar-text)', borderColor: 'var(--color-brand)' }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      )}

      {/* Overlay escuro — mobile apenas */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 md:hidden"
          onClick={closeMobile}
        />
      )}

      <aside
        className={cn(
          'flex flex-col fixed left-3 top-3 bottom-3 z-40 rounded-2xl border-l-[3px] shadow-[0_4px_16px_rgba(0,0,0,0.08),0_1px_3px_rgba(0,0,0,0.06)] transition-all duration-200 bg-white',
          // Botões (áreas, busca, recolher, menu do usuário) com cursor de link
          '[&_button]:cursor-pointer',
          // Mobile: sempre 240px. Desktop: 64px retraído ou 240px expandido.
          expanded ? 'w-60' : 'w-60 md:w-16',
          // Mobile: oculto por padrão, desliza ao abrir. Desktop: sempre visível.
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-[calc(100%+1rem)] md:translate-x-0',
        )}
        style={{ borderColor: 'var(--color-brand)' }}
      >
        {/* Logo + recolher */}
        <div className={cn('relative flex flex-col items-center pt-8 pb-5', expanded ? 'px-5' : 'px-5 md:px-2 md:pt-12')}>
          <button
            onClick={handleToggle}
            className={cn(
              'absolute top-3 p-1 rounded-md hover:bg-gray-100 transition-colors',
              expanded ? 'right-3' : 'right-3 md:right-1/2 md:translate-x-1/2',
            )}
            style={{ color: 'var(--color-sidebar-text)' }}
            aria-label={expanded ? 'Recolher menu' : 'Expandir menu'}
          >
            <svg
              width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              className={cn('transition-transform', !expanded && 'md:rotate-180')}
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          {/* Expandida: logo completa. Retraída (desktop): só o símbolo */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoUrl || '/logo-casa-empresarial-completa.svg'}
            alt={logoUrl ? 'Logo da empresa' : 'Casa Empresarial'}
            className={cn('object-contain', hideWhenCollapsed)}
            style={{ maxWidth: 170, maxHeight: 72 }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoReduzidaUrl || '/logo-casa-empresarial-reduzida.svg'}
            alt={logoReduzidaUrl ? 'Logo da empresa' : 'Casa Empresarial'}
            className={cn('hidden object-contain', !expanded && 'md:block')}
            style={{ width: 36, height: 36 }}
          />
        </div>

        {/* Busca */}
        <div className={cn('px-3 mb-4', !expanded && 'md:px-2')}>
          <label
            className={cn('flex items-center gap-2 h-10 px-3 rounded-xl border cursor-text', !expanded && 'md:hidden')}
            style={{ borderColor: 'var(--color-bg-surface)', color: 'var(--color-text-muted)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQuery('')
                if (e.key === 'Enter' && results?.[0]) navigateTo(results[0].href)
              }}
              placeholder="Buscar"
              className="flex-1 min-w-0 bg-transparent text-sm outline-none"
              style={{ color: 'var(--color-text-primary)' }}
            />
            <kbd
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0"
              style={{ borderColor: 'var(--color-bg-surface)', backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-sidebar-text)' }}
            >
              Ctrl K
            </kbd>
          </label>
          <button
            onClick={() => { setSidebarExpanded(true); setTimeout(() => searchRef.current?.focus(), 0) }}
            className={cn('hidden w-full h-10 items-center justify-center rounded-xl hover:bg-gray-50', !expanded && 'md:flex')}
            style={{ color: 'var(--color-text-muted)' }}
            aria-label="Buscar"
            title="Buscar (Ctrl K)"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>
        </div>

        {/* Nav */}
        <nav className={cn('flex-1 overflow-y-auto px-3', !expanded && 'md:px-2')}>
          {results ? (
            results.length === 0 ? (
              <p className="px-3 py-2 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                Nada encontrado.
              </p>
            ) : (
              results.map((r) => (
                <button
                  key={r.href}
                  onClick={() => navigateTo(r.href)}
                  className="w-full flex flex-col items-start px-3 py-2 rounded-xl mb-0.5 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="text-sm font-medium" style={{ color: 'var(--color-text-primary)' }}>{r.label}</span>
                  {r.group && <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{r.group}</span>}
                </button>
              ))
            )
          ) : (
            <>
              {comoColaborador ? (
                <div className={cn('mb-3 rounded-xl px-3 py-2.5', hideWhenCollapsed)} style={{ backgroundColor: 'var(--color-brand-light)' }}>
                  <p className="text-xs font-semibold" style={{ color: 'var(--color-brand)' }}>Você está como colaborador</p>
                  <button type="button" onClick={() => alternarModo(false)} className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium hover:underline cursor-pointer" style={{ color: 'var(--color-sidebar-text)' }}>
                    <Icon name="swap" size={13} /> Voltar para a gestão
                  </button>
                </div>
              ) : tituloSecao('SUA CASA', `${areaCount} ${areaCount === 1 ? 'ÁREA' : 'ÁREAS'}`, true)}

              {navItems.map((item) => {
                if (!item.children) return itemSimples(item, pathname === item.href)

                const naDashboard = !!item.dashboard && pathname === item.dashboard
                const isGroupActive = naDashboard || item.children.some((c) => pathname.startsWith(c.href))
                const isOpen = openGroups.has(item.label)

                // Retraído no desktop: o clique expande a sidebar e abre o grupo
                const expandirSeRetraido = () => {
                  if (!expanded && window.matchMedia('(min-width: 768px)').matches) {
                    setSidebarExpanded(true)
                    setOpenGroups((prev) => new Set(prev).add(item.label))
                    return true
                  }
                  return false
                }

                const seta = (
                  <svg
                    width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                    className={cn('shrink-0 transition-transform duration-200', isOpen && 'rotate-180')}
                    style={{ color: naDashboard ? '#FFFFFF' : 'var(--color-text-muted)' }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                )

                return (
                  <div key={item.label} className="mb-1">
                    {item.dashboard ? (
                      // Área com dashboard: nome → dashboard; seta → abre/fecha o submenu
                      <div
                        className={cn(
                          'flex items-center h-11 rounded-xl transition-colors',
                          !naDashboard && 'hover:bg-gray-50',
                        )}
                        style={naDashboard ? { backgroundColor: 'var(--color-primary-dark)' } : undefined}
                      >
                        <Link
                          href={item.dashboard}
                          onClick={() => { expandirSeRetraido(); closeMobile() }}
                          className={cn(
                            'flex-1 min-w-0 h-full flex items-center gap-3 pl-3 text-[15px]',
                            naDashboard ? 'font-bold' : 'font-semibold',
                            !expanded && 'md:justify-center md:px-0',
                          )}
                          style={{
                            fontFamily: 'Manrope',
                            color: naDashboard ? '#FFFFFF' : isGroupActive ? 'var(--color-primary-darker)' : 'var(--color-sidebar-text)',
                          }}
                          title={!expanded ? item.label : `Dashboard ${item.label}`}
                        >
                          <Icon name={item.icon} />
                          <span className={cn('flex-1 truncate text-left', hideWhenCollapsed)}>{item.label}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleGroup(item.label)}
                          className={cn('h-full px-3 flex items-center rounded-r-xl cursor-pointer', !naDashboard && 'hover:bg-gray-100', hideWhenCollapsed)}
                          aria-label={isOpen ? `Recolher ${item.label}` : `Expandir ${item.label}`}
                          aria-expanded={isOpen}
                        >
                          {seta}
                        </button>
                      </div>
                    ) : (
                      // Área sem dashboard: a linha toda abre/fecha o submenu
                      <button
                        onClick={() => { if (!expandirSeRetraido()) toggleGroup(item.label) }}
                        className={cn(
                          'w-full flex items-center gap-3 px-3 h-11 rounded-xl text-[15px] font-semibold transition-colors hover:bg-gray-50',
                          !expanded && 'md:justify-center md:px-0',
                        )}
                        style={{
                          fontFamily: 'Manrope',
                          color: isGroupActive ? 'var(--color-primary-darker)' : 'var(--color-sidebar-text)',
                        }}
                        title={!expanded ? item.label : undefined}
                        aria-expanded={isOpen}
                      >
                        <Icon name={item.icon} />
                        <span className={cn('flex-1 truncate text-left', hideWhenCollapsed)}>{item.label}</span>
                        <span className={cn(hideWhenCollapsed)}>{seta}</span>
                      </button>
                    )}

                    {isOpen && (
                      <div
                        className={cn('ml-[21px] pl-3 border-l mt-0.5 mb-1', hideWhenCollapsed)}
                        style={{ borderColor: 'var(--color-bg-surface)' }}
                      >
                        {item.children.map((child) => {
                          // Item mais específico que bate com o endereço (o Dashboard /admin não fica ativo em /admin/…)
                          const ativo = item.children
                            .filter((c) => pathname === c.href || pathname.startsWith(c.href + '/'))
                            .sort((a, b) => b.href.length - a.href.length)[0]
                          const active = ativo?.href === child.href
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              onClick={closeMobile}
                              draggable={!!child.paginaId}
                              onDragStart={child.paginaId ? (ev) => { ev.dataTransfer.setData('text/plain', child.paginaId!); ev.dataTransfer.effectAllowed = 'move'; setArrastandoPagina(child.paginaId!) } : undefined}
                              onDragEnd={child.paginaId ? () => setArrastandoPagina(null) : undefined}
                              onDragOver={child.paginaId ? (ev) => { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move' } : undefined}
                              onDrop={child.paginaId && item.grupoKey ? (ev) => {
                                ev.preventDefault()
                                const arrastadaId = ev.dataTransfer.getData('text/plain')
                                setArrastandoPagina(null)
                                if (arrastadaId) reordenarPagina(item.grupoKey!, item.children, arrastadaId, child.paginaId!)
                              } : undefined}
                              className={cn(
                                'flex items-center px-3 py-1.5 rounded-lg text-sm transition-colors mb-0.5',
                                active ? 'font-semibold' : 'hover:bg-gray-50',
                              )}
                              style={{
                                opacity: arrastandoPagina === child.paginaId ? 0.4 : 1,
                                ...(active
                                  // Mesmo destaque do item principal ativo (ex.: Visão geral)
                                  ? { backgroundColor: 'var(--color-primary-dark)', color: '#FFFFFF' }
                                  : { color: 'var(--color-sidebar-text)' }),
                              }}
                            >
                              <span className="flex-1 truncate">{child.label}</span>
                            </Link>
                          )
                        })}
                        {item.grupoKey && companyId && (
                          <button
                            type="button"
                            onClick={() => { setNovaPaginaGrupo(item.grupoKey!); closeMobile() }}
                            className="w-full flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors mb-0.5 hover:bg-gray-50"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            <Icon name="plus" size={14} />
                            Adicionar página
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Atalhos: lista abaixo das áreas; retraído, só os ícones */}
              {atalhosNoMenu.length > 0 && (
                <div className="mb-2">
                  {tituloSecao('SOU COLABORADOR', undefined, comoColaborador)}
                  {atalhosNoMenu.map((a) => itemSimples(a, pathname === a.href || pathname.startsWith(a.href + '/')))}
                </div>
              )}
            </>
          )}
        </nav>

        {/* Data/hora e usuário */}
        <div className={cn('mx-3 mb-3 pt-3 border-t', !expanded && 'md:mx-2')} style={{ borderColor: 'var(--color-bg-surface)' }}>
          <SidebarClock compact={!expanded} />
          <UserMenu
            userName={userName}
            userEmail={userEmail}
            userAvatar={userAvatar}
            companies={companies}
            compact={!expanded}
            onNavigate={closeMobile}
            perfilNome={perfilNome}
            permissoes={permissoes}
            modo={acessoDuplo ? { colaborador: comoColaborador, alternar: alternarModo } : undefined}
          />
        </div>
      </aside>

      {companyId && (
        <ModalNovaPagina
          open={!!novaPaginaGrupo}
          onClose={() => setNovaPaginaGrupo(null)}
          grupo={novaPaginaGrupo}
          companyId={companyId}
        />
      )}
    </>
  )
}
