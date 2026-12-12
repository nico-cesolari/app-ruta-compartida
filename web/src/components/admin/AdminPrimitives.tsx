// Archivo: web/src/components/admin/AdminPrimitives.tsx
import type { CSSProperties, ReactNode } from "react";

export const adminTheme = {
  ink: "#14213D",
  inkSoft: "#263650",
  muted: "#718096",
  subtle: "#8792A3",
  line: "#E7EBF0",
  surface: "#FFFFFF",
  canvas: "#F5F7FA",
  orange: "#F28C28",
  orangeDark: "#A9561D",
  orangeSoft: "#FFF3E8",
  green: "#25734D",
  greenSoft: "#F2F9F4",
  red: "#A9342B",
  redSoft: "#FFF2F0",
} as const;

type SurfaceProps = {
  children: ReactNode;
  as?: "section" | "div" | "article" | "p";
  padding?: number | string;
  style?: CSSProperties;
  ariaLabel?: string;
};

export function AdminSurface({
  children,
  as = "section",
  padding = 20,
  style,
  ariaLabel,
}: SurfaceProps) {
  const Component = as;
  return (
    <Component
      aria-label={ariaLabel}
      style={{
        minWidth: 0,
        padding,
        border: `1px solid ${adminTheme.line}`,
        borderRadius: 17,
        background: adminTheme.surface,
        boxShadow: "0 6px 22px rgba(25,42,68,.035)",
        ...style,
      }}
    >
      {children}
    </Component>
  );
}

export function AdminPill({
  children,
  tone = "neutral",
  style,
}: {
  children: ReactNode;
  tone?: "neutral" | "orange" | "green" | "red";
  style?: CSSProperties;
}) {
  const palette = {
    neutral: { color: "#667287", background: "#F2F4F7", border: "#E7EBF0" },
    orange: { color: "#9C531C", background: "#FFF7EF", border: "#F1D8C2" },
    green: { color: adminTheme.green, background: adminTheme.greenSoft, border: "#D7EADE" },
    red: { color: adminTheme.red, background: adminTheme.redSoft, border: "#F1D8D4" },
  }[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        minHeight: 30,
        padding: "6px 10px",
        border: `1px solid ${palette.border}`,
        borderRadius: 999,
        color: palette.color,
        background: palette.background,
        fontSize: 10,
        fontWeight: 800,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

export function AdminMetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <AdminSurface
      as="article"
      padding="17px 18px"
      style={{ display: "grid", alignContent: "start", gap: 5, minHeight: 112 }}
    >
      <span style={{ color: "#68758A", fontSize: 10, fontWeight: 800, lineHeight: 1.4 }}>
        {label}
      </span>
      <strong style={{ color: adminTheme.ink, fontSize: 26, fontWeight: 850, lineHeight: 1.1, letterSpacing: -.8, fontVariantNumeric: "tabular-nums" }}>
        {value}
      </strong>
      <small style={{ color: adminTheme.subtle, fontSize: 9, lineHeight: 1.45 }}>
        {detail}
      </small>
    </AdminSurface>
  );
}

export function AdminEmptyState({
  title,
  description,
  icon = "✓",
  tone = "green",
}: {
  title: string;
  description: string;
  icon?: string;
  tone?: "green" | "neutral" | "orange" | "red";
}) {
  const palette = {
    green: { color: adminTheme.green, background: adminTheme.greenSoft, icon: "#DFF1E5" },
    neutral: { color: adminTheme.inkSoft, background: "#F8FAFC", icon: "#EDF1F5" },
    orange: { color: adminTheme.orangeDark, background: "#FFFAF5", icon: "#FFF0E1" },
    red: { color: adminTheme.red, background: adminTheme.redSoft, icon: "#FBE3E0" },
  }[tone];
  return (
    <AdminSurface
      as="div"
      padding={22}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 15,
        color: palette.color,
        background: palette.background,
        boxShadow: "none",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          display: "grid",
          flex: "0 0 42px",
          width: 42,
          height: 42,
          placeItems: "center",
          borderRadius: 13,
          color: palette.color,
          background: palette.icon,
          fontSize: 20,
          fontWeight: 900,
        }}
      >
        {icon}
      </span>
      <div style={{ minWidth: 0 }}>
        <strong style={{ display: "block", color: palette.color, fontSize: 14, fontWeight: 850 }}>
          {title}
        </strong>
        <p style={{ margin: "5px 0 0", color: adminTheme.muted, fontSize: 11, lineHeight: 1.6 }}>
          {description}
        </p>
      </div>
    </AdminSurface>
  );
}

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: 20,
        marginBottom: 25,
      }}
    >
      <div style={{ minWidth: 0, flex: "1 1 320px" }}>
        <span
          style={{
            display: "block",
            marginBottom: 8,
            color: "#AD642C",
            fontSize: 9,
            fontWeight: 900,
            letterSpacing: 1.45,
          }}
        >
          {eyebrow}
        </span>
        <h1
          style={{
            margin: 0,
            color: adminTheme.ink,
            fontSize: "clamp(27px, 2.4vw, 34px)",
            fontWeight: 850,
            letterSpacing: -1.15,
            lineHeight: 1.13,
          }}
        >
          {title}
        </h1>
        <p style={{ margin: "8px 0 0", color: adminTheme.muted, fontSize: 12, lineHeight: 1.6 }}>
          {description}
        </p>
      </div>
      {children ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 9,
            maxWidth: "100%",
            padding: 7,
            border: `1px solid ${adminTheme.line}`,
            borderRadius: 13,
            background: "rgba(255,255,255,.9)",
            boxShadow: "0 5px 18px rgba(24,39,63,.035)",
          }}
        >
          {children}
        </div>
      ) : null}
    </header>
  );
}

export function AdminRefreshControls({
  live,
  onLiveChange,
  interval,
  onIntervalChange,
  updatedLabel,
  updatedTitle,
  stale,
  refreshing,
  onRefresh,
}: {
  live: boolean;
  onLiveChange: (value: boolean) => void;
  interval: number;
  onIntervalChange: (value: number) => void;
  updatedLabel: string;
  updatedTitle: string;
  stale: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const controlStyle: CSSProperties = {
    minHeight: 32,
    border: `1px solid ${adminTheme.line}`,
    borderRadius: 8,
    color: adminTheme.inkSoft,
    background: "#FFFFFF",
    fontSize: 10,
    fontWeight: 700,
  };
  return (
    <>
      <label style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "0 5px", color: "#58677E", fontSize: 10, fontWeight: 800, cursor: "pointer" }}>
        <input type="checkbox" checked={live} onChange={(event) => onLiveChange(event.target.checked)} style={{ width: 15, height: 15, margin: 0, accentColor: "#E77B24" }} />
        En vivo
      </label>
      <label style={{ display: "inline-flex", alignItems: "center", gap: 6, paddingLeft: 10, borderLeft: "1px solid #EDF0F4", color: adminTheme.muted, fontSize: 10, fontWeight: 750 }}>
        Cada
        <select value={interval} onChange={(event) => onIntervalChange(Number(event.target.value))} style={{ ...controlStyle, minHeight: 30, padding: "5px 8px" }}>
          <option value={15}>15 s</option>
          <option value={30}>30 s</option>
          <option value={60}>1 min</option>
          <option value={120}>2 min</option>
        </select>
      </label>
      <time
        title={updatedTitle}
        style={{
          color: stale ? "#A55B19" : adminTheme.subtle,
          fontSize: 9,
          fontWeight: stale ? 850 : 650,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
        }}
      >
        {updatedLabel}{stale ? " · desactualizado" : ""}
      </time>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        style={{
          ...controlStyle,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
          minHeight: 35,
          padding: "0 13px",
          borderColor: "#E8D6C7",
          color: "#96501B",
          background: "#FFF9F3",
          cursor: refreshing ? "wait" : "pointer",
          opacity: refreshing ? 0.65 : 1,
        }}
      >
        <span aria-hidden="true" style={{ fontSize: 17, lineHeight: 1 }}>↻</span>
        {refreshing ? "Actualizando…" : "Actualizar"}
      </button>
    </>
  );
}

export function AdminEnvironmentNotice({
  environment,
  isProduction,
  sqliteWarning,
}: {
  environment: string;
  isProduction: boolean;
  sqliteWarning: boolean;
}) {
  const tone = isProduction
    ? { color: "#216B49", background: "#F0F8F2", border: "#D6E9DC", symbol: "●", label: "Producción" }
    : { color: "#8B470B", background: "#FFF7EF", border: "#F1DDCB", symbol: "!", label: "Instancia no productiva" };
  return (
    <AdminSurface
      as="div"
      padding="9px 13px"
      style={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 9,
        marginBottom: 20,
        borderColor: tone.border,
        borderRadius: 12,
        color: tone.color,
        background: tone.background,
        boxShadow: "none",
        fontSize: 10,
      }}
    >
      <strong aria-hidden="true">{tone.symbol}</strong>
      <strong>Entorno: {environment}</strong>
      <span>{tone.label}</span>
      {sqliteWarning ? (
        <strong style={{ flexBasis: "100%", color: "#A02F28", lineHeight: 1.5 }}>
          SQLite en producción: migrá a PostgreSQL antes de operar con usuarios reales.
        </strong>
      ) : null}
    </AdminSurface>
  );
}

export function AdminNotice({
  type,
  children,
}: {
  type: "success" | "error";
  children: ReactNode;
}) {
  const tone = type === "success"
    ? { color: "#166843", background: "#EFF8F2", border: "#CDE8D6", icon: "✓" }
    : { color: "#962B24", background: "#FFF2F0", border: "#F0D4D0", icon: "!" };
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 10,
        margin: "0 0 17px",
        padding: "12px 15px",
        border: `1px solid ${tone.border}`,
        borderRadius: 12,
        color: tone.color,
        background: tone.background,
        fontSize: 11,
        lineHeight: 1.55,
      }}
    >
      <strong aria-hidden="true">{tone.icon}</strong>
      <span>{children}</span>
    </div>
  );
}

export interface AdminPriorityItem {
  key: string;
  title: string;
  count: number;
  detail: string;
  icon: string;
  onSelect: () => void;
}

export function AdminAttentionOverview({
  items,
  total,
  loaded,
  updatedLabel,
  loading,
  hasError,
  footnote,
}: {
  items: AdminPriorityItem[];
  total: number;
  loaded: boolean;
  updatedLabel: string;
  loading: boolean;
  hasError: boolean;
  footnote: string;
}) {
  return (
    <section style={{ display: "grid", gap: 17, minWidth: 0 }}>
      <AdminSurface
        padding="25px 29px"
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 20,
          minHeight: 138,
          overflow: "hidden",
          background: "radial-gradient(circle at 91% 18%, rgba(242,140,40,.12), transparent 12rem), linear-gradient(112deg,#FFFFFF 0%,#FFFDFB 62%,#F8FBFF 100%)",
        }}
      >
        <div style={{ position: "relative", zIndex: 1, minWidth: 0, flex: "1 1 290px" }}>
          <span style={{ display: "block", marginBottom: 9, color: "#B66A31", fontSize: 9, fontWeight: 900, letterSpacing: 1.35 }}>
            SEGUIMIENTO DEL EQUIPO
          </span>
          <h2 style={{ margin: 0, color: adminTheme.ink, fontSize: "clamp(21px, 2vw, 25px)", fontWeight: 850, letterSpacing: -.75 }}>
            Requiere tu atención
          </h2>
          <p style={{ maxWidth: 560, margin: "8px 0 0", color: adminTheme.muted, fontSize: 11, lineHeight: 1.6 }}>
            Las prioridades que necesitan una revisión o acción administrativa.
          </p>
        </div>
        <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "flex-end", flexDirection: "column", gap: 9 }}>
          {loaded ? (
            <AdminPill tone={total > 0 ? "orange" : "green"} style={{ minHeight: 39, padding: "7px 13px", borderRadius: 11 }}>
              <strong style={{ fontSize: 19, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{total.toLocaleString("es-AR")}</strong>
              {total === 1 ? "pendiente" : "pendientes"}
            </AdminPill>
          ) : null}
          <span style={{ color: adminTheme.subtle, fontSize: 9, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{updatedLabel}</span>
        </div>
      </AdminSurface>

      {!loaded ? (
        <AdminEmptyState
          icon={loading ? "…" : "!"}
          tone={hasError ? "red" : "neutral"}
          title={hasError ? "No pudimos consultar las colas" : "Consultando el estado operativo"}
          description={hasError ? "Revisá la conexión con la API y volvé a actualizar." : "Estamos reuniendo los pendientes de seguridad, comunidad y finanzas."}
        />
      ) : total === 0 ? (
        <AdminEmptyState
          title="Todo al día"
          description="No hay pendientes en las colas administrativas que controla este panel."
        />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,250px),1fr))", gap: 13 }}>
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.onSelect}
              aria-label={`${item.title}: ${item.count}. Ir a revisar`}
              style={{
                display: "flex",
                minWidth: 0,
                minHeight: 184,
                flexDirection: "column",
                alignItems: "flex-start",
                padding: "18px 19px 15px",
                border: `1px solid ${adminTheme.line}`,
                borderRadius: 16,
                color: adminTheme.ink,
                background: "#FFFFFF",
                boxShadow: "0 5px 18px rgba(25,42,68,.035)",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <span style={{ display: "grid", width: 36, height: 36, placeItems: "center", marginBottom: 12, border: "1px solid #F5E4D5", borderRadius: 11, color: adminTheme.orangeDark, background: "linear-gradient(145deg,#FFF7EF,#FFEDDD)", fontSize: 17, fontWeight: 850 }}>
                {item.icon}
              </span>
              <span style={{ color: "#5D6A80", fontSize: 11, fontWeight: 800, lineHeight: 1.45 }}>{item.title}</span>
              <strong style={{ marginTop: 8, color: adminTheme.ink, fontSize: 31, fontWeight: 850, letterSpacing: -1, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>
                {item.count.toLocaleString("es-AR")}
              </strong>
              <small style={{ marginTop: 6, color: "#7D8899", fontSize: 10, lineHeight: 1.5 }}>{item.detail}</small>
              <span style={{ width: "100%", marginTop: "auto", paddingTop: 12, borderTop: "1px solid #F0F2F5", color: "#AE5C21", fontSize: 10, fontWeight: 850 }}>
                Ir a revisar <span aria-hidden="true">→</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <AdminSurface
        as="p"
        padding="11px 14px"
        style={{ margin: 0, borderRadius: 11, color: "#7C8798", background: "rgba(255,255,255,.72)", boxShadow: "none", fontSize: 10, lineHeight: 1.6 }}
      >
        {footnote}
      </AdminSurface>
    </section>
  );
}

export interface AdminKpi {
  label: string;
  value: number | null;
  detail: string;
}

export function AdminKpiGrid({ items }: { items: AdminKpi[] }) {
  return (
    <section
      aria-label="Indicadores generales"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,205px),1fr))",
        gap: 12,
      }}
    >
      {items.map((item) => (
        <AdminMetricCard
          key={item.label}
          label={item.label}
          value={item.value === null ? "—" : item.value.toLocaleString("es-AR")}
          detail={item.detail}
        />
      ))}
    </section>
  );
}

export interface AdminActivityEntry {
  id: string;
  title: string;
  description: string;
  when: ReactNode;
  source: string;
  onSelect: () => void;
}

export function AdminActivityFeed({
  items,
  loaded,
  available,
  onViewAll,
}: {
  items: AdminActivityEntry[];
  loaded: boolean;
  available: boolean;
  onViewAll: () => void;
}) {
  return (
    <AdminSurface padding={0} style={{ overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "17px 19px", borderBottom: `1px solid ${adminTheme.line}` }}>
        <div>
          <h3 style={{ margin: 0, color: adminTheme.ink, fontSize: 13, fontWeight: 850 }}>Actividad reciente</h3>
          <p style={{ margin: "5px 0 0", color: adminTheme.muted, fontSize: 10 }}>Últimos movimientos registrados en la plataforma</p>
        </div>
        <button type="button" onClick={onViewAll} style={{ border: 0, padding: "7px 0 7px 8px", color: adminTheme.orangeDark, background: "transparent", fontSize: 10, fontWeight: 850, whiteSpace: "nowrap", cursor: "pointer" }}>
          Ver historial →
        </button>
      </div>
      {items.length ? (
        <div style={{ display: "grid", padding: "2px 19px" }}>
          {items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onSelect}
              style={{
                display: "grid",
                gridTemplateColumns: "10px minmax(0,1fr) auto",
                alignItems: "start",
                gap: 11,
                width: "100%",
                padding: "13px 0",
                border: 0,
                borderBottom: index === items.length - 1 ? 0 : `1px solid ${adminTheme.line}`,
                color: adminTheme.ink,
                background: "transparent",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              <span aria-hidden="true" style={{ width: 7, height: 7, marginTop: 4, borderRadius: "50%", background: item.source === "Auditoría API" ? "#5B83AA" : adminTheme.orange }} />
              <span style={{ display: "grid", minWidth: 0, gap: 4 }}>
                <strong style={{ color: adminTheme.inkSoft, fontSize: 10, fontWeight: 800, overflowWrap: "anywhere" }}>{item.title}</strong>
                <span style={{ color: adminTheme.muted, fontSize: 10, lineHeight: 1.5, overflowWrap: "anywhere" }}>{item.description}</span>
                <span style={{ color: adminTheme.subtle, fontSize: 9 }}>{item.source}</span>
              </span>
              <span style={{ color: adminTheme.subtle, fontSize: 9, whiteSpace: "nowrap" }}>{item.when}</span>
            </button>
          ))}
        </div>
      ) : (
        <div role="status" style={{ padding: "22px 19px", color: adminTheme.muted, fontSize: 10, lineHeight: 1.6 }}>
          {!loaded ? "Cargando los últimos movimientos…" : available ? "Todavía no hay actividad reciente para mostrar." : "No se pudo consultar el historial. El resto del panel sigue disponible."}
        </div>
      )}
    </AdminSurface>
  );
}

export interface AdminQuickAction {
  title: string;
  description: string;
  icon: string;
  onSelect: () => void;
}

export function AdminQuickLinks({ items }: { items: AdminQuickAction[] }) {
  return (
    <AdminSurface padding={0} style={{ overflow: "hidden" }}>
      <div style={{ padding: "17px 19px", borderBottom: `1px solid ${adminTheme.line}` }}>
        <h3 style={{ margin: 0, color: adminTheme.ink, fontSize: 13, fontWeight: 850 }}>Accesos de trabajo</h3>
        <p style={{ margin: "5px 0 0", color: adminTheme.muted, fontSize: 10 }}>Atajos a las áreas que más se consultan</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,210px),1fr))", gap: 8, padding: 13 }}>
        {items.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={item.onSelect}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 11,
              minWidth: 0,
              minHeight: 60,
              padding: "10px 11px",
              border: `1px solid ${adminTheme.line}`,
              borderRadius: 11,
              color: adminTheme.inkSoft,
              background: "#FFFFFF",
              textAlign: "left",
              cursor: "pointer",
            }}
          >
            <span aria-hidden="true" style={{ display: "grid", flex: "0 0 32px", width: 32, height: 32, placeItems: "center", borderRadius: 10, color: adminTheme.orangeDark, background: adminTheme.orangeSoft, fontSize: 16, fontWeight: 850 }}>{item.icon}</span>
            <span style={{ display: "grid", minWidth: 0, gap: 3 }}>
              <strong style={{ color: adminTheme.inkSoft, fontSize: 10, fontWeight: 850 }}>{item.title}</strong>
              <small style={{ color: adminTheme.muted, fontSize: 9, lineHeight: 1.4 }}>{item.description}</small>
            </span>
            <span aria-hidden="true" style={{ marginLeft: "auto", color: "#A7AFBB", fontSize: 13 }}>→</span>
          </button>
        ))}
      </div>
    </AdminSurface>
  );
}

export interface AdminWorkItem {
  id: string;
  title: string;
  subtitle: string;
  status: string;
  priority?: "high" | "normal" | "low";
  waiting?: ReactNode;
  updated: ReactNode;
  onSelect: () => void;
}

export interface AdminWorkGroup {
  key: string;
  title: string;
  description: string;
  count: number;
  available: boolean;
  items: AdminWorkItem[];
  onViewAll: () => void;
}

export function AdminWorkBoard({ groups }: { groups: AdminWorkGroup[] }) {
  return (
    <section style={{ display: "grid", gap: 12, minWidth: 0 }}>
      <div>
        <h2 style={{ margin: 0, color: adminTheme.ink, fontSize: 16, fontWeight: 850, letterSpacing: -.35 }}>
          Bandeja de trabajo
        </h2>
        <p style={{ margin: "5px 0 0", color: adminTheme.muted, fontSize: 10, lineHeight: 1.55 }}>
          Las reservas pendientes más antiguas y los tickets de mayor prioridad aparecen primero.
        </p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))", gap: 13, alignItems: "start" }}>
        {groups.map((group) => (
          <AdminSurface key={group.key} padding={0} style={{ overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "15px 17px", borderBottom: `1px solid ${adminTheme.line}` }}>
              <div style={{ minWidth: 0 }}>
                <h3 style={{ margin: 0, color: adminTheme.ink, fontSize: 12, fontWeight: 850 }}>{group.title}</h3>
                <p style={{ margin: "4px 0 0", color: adminTheme.muted, fontSize: 9, lineHeight: 1.45 }}>{group.description}</p>
              </div>
              <AdminPill tone={group.count > 0 ? "orange" : "green"}>{group.count.toLocaleString("es-AR")}</AdminPill>
            </div>
            {group.items.length ? (
              <div style={{ display: "grid", padding: "2px 17px" }}>
                {group.items.map((item, index) => {
                  const priority = item.priority === "high"
                    ? { color: "#9B332A", background: "#FFF1EF" }
                    : item.priority === "low"
                      ? { color: "#647084", background: "#F1F3F6" }
                      : { color: "#94601B", background: "#FFF7E9" };
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onSelect}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "minmax(0,1fr) auto",
                        alignItems: "center",
                        gap: 9,
                        width: "100%",
                        padding: "12px 0",
                        border: 0,
                        borderBottom: index === group.items.length - 1 ? 0 : `1px solid ${adminTheme.line}`,
                        color: adminTheme.ink,
                        background: "transparent",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <span style={{ display: "grid", minWidth: 0, gap: 4 }}>
                        <strong style={{ color: adminTheme.inkSoft, fontSize: 10, fontWeight: 850, overflowWrap: "anywhere" }}>{item.title}</strong>
                        <span style={{ color: adminTheme.muted, fontSize: 9, lineHeight: 1.5, overflowWrap: "anywhere" }}>{item.subtitle}</span>
                        <span style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, paddingTop: 2 }}>
                          <span style={{ padding: "3px 6px", borderRadius: 6, color: "#5F6D82", background: "#F2F4F7", fontSize: 8, fontWeight: 800 }}>{item.status}</span>
                          {item.priority ? <span style={{ padding: "3px 6px", borderRadius: 6, color: priority.color, background: priority.background, fontSize: 8, fontWeight: 800 }}>{item.priority === "high" ? "Prioridad alta" : item.priority === "low" ? "Prioridad baja" : "Prioridad normal"}</span> : null}
                        </span>
                      </span>
                      <span style={{ display: "grid", justifyItems: "end", gap: 5, color: adminTheme.subtle, fontSize: 9, textAlign: "right" }}>
                        {item.waiting ? (
                          <span style={{ display: "grid", justifyItems: "end", gap: 2 }}>
                            <small style={{ color: "#A65C25", fontSize: 7, fontWeight: 900, letterSpacing: .55 }}>EN COLA DESDE</small>
                            <strong style={{ color: adminTheme.inkSoft, fontSize: 9, fontWeight: 800 }}>{item.waiting}</strong>
                          </span>
                        ) : null}
                        <span style={{ display: "grid", justifyItems: "end", gap: 2 }}>
                          <small style={{ color: adminTheme.subtle, fontSize: 7, fontWeight: 800, letterSpacing: .45 }}>ÚLTIMO CAMBIO</small>
                          {item.updated}
                        </span>
                        <span aria-hidden="true" style={{ color: adminTheme.orangeDark, fontSize: 13 }}>→</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div role="status" style={{ padding: "19px 17px", color: adminTheme.muted, fontSize: 10, lineHeight: 1.6 }}>
                {!group.available
                  ? "No se pudo consultar esta bandeja. El resto del panel sigue disponible."
                  : group.count === 0
                    ? "No hay casos pendientes en esta bandeja."
                    : "No aparecieron casos pendientes entre los registros recientes consultados."}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", padding: "9px 17px", borderTop: `1px solid ${adminTheme.line}`, background: "#FBFCFD" }}>
              <button type="button" onClick={group.onViewAll} style={{ border: 0, padding: "5px 0", color: adminTheme.orangeDark, background: "transparent", fontSize: 9, fontWeight: 850, cursor: "pointer" }}>
                Abrir bandeja completa →
              </button>
            </div>
          </AdminSurface>
        ))}
      </div>
    </section>
  );
}
