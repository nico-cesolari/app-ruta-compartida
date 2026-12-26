// Archivo: mobile/src/modules/reservas/presentation/components/SelectorActividadReservas.tsx
/** Accesos a las vistas completas de viajes y paquetes del pasajero. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';

export type TipoActividadReservas = 'viajes' | 'paquetes';

const base = (color: string) => ({
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

const TRAZO_AUTO_ORIGINAL = 'M383 573L383 583L388 597L393 606L400 613L415 619L607 619L615 617L621 614L629 607L634 599L640 582L640 574L638 569L634 565L626 562L396 562L390 564L385 569Z M406 584L407 583L616 583L617 586L614 592L607 598L416 598L410 594L407 589Z M813 523L806 515L797 510L782 508L751 514L731 521L713 530L699 540L692 547L684 559L680 572L680 582L685 595L693 603L699 606L707 608L728 608L729 607L763 605L764 604L784 602L798 597L806 591L811 585L816 575L819 565L819 557L820 556L819 540Z M797 537L799 544L799 561L798 565L794 573L786 580L766 584L735 586L734 587L717 587L716 588L708 587L704 585L701 581L701 572L703 567L709 559L717 552L736 541L755 534L778 529L789 529Z M210 523L204 539L204 546L203 547L204 565L210 582L214 588L225 597L239 602L258 604L259 605L293 607L294 608L317 608L324 606L331 602L339 593L342 586L343 573L341 564L336 554L324 540L303 526L272 514L241 508L226 510L217 515Z M226 537L234 529L245 529L271 535L289 542L303 550L315 560L322 572L322 581L319 585L311 588L275 586L274 585L256 584L255 583L239 581L235 579L228 572L224 561L224 544Z M125 378L120 390L119 408L121 418L126 427L132 433L141 438L185 448L173 467L162 489L156 506L150 538L149 579L148 580L150 637L151 638L152 661L154 670L154 788L159 803L167 814L176 821L184 825L197 828L264 828L276 825L284 821L296 810L300 804L305 792L306 787L306 746L307 745L341 746L342 747L369 747L370 748L470 749L471 750L615 749L616 748L652 748L653 747L680 747L681 746L716 745L717 746L717 787L720 798L726 809L736 819L747 825L759 828L826 828L827 827L832 827L843 823L851 818L859 810L863 804L869 788L869 669L871 660L873 621L874 620L874 592L875 591L874 552L873 551L873 539L872 538L871 524L864 497L852 471L838 448L847 445L878 439L884 437L892 432L899 424L903 414L903 409L904 408L903 390L898 378L890 370L883 366L875 364L832 364L819 369L811 377L807 384L807 386L805 387L797 362L777 310L764 283L764 281L753 260L738 238L725 225L713 217L695 210L659 203L624 200L623 199L612 199L611 198L580 197L579 196L550 196L549 195L473 195L472 196L425 197L424 198L411 198L410 199L371 202L370 203L357 204L331 209L314 215L302 222L284 239L276 250L264 271L248 305L231 348L219 384L217 387L211 376L205 370L198 366L191 364L148 364L143 365L134 369Z M846 726L846 785L842 794L836 800L828 804L758 804L751 801L744 794L740 784L740 745L743 743L758 743L759 742L788 741L789 740L801 740L802 739L818 738L831 734L844 725Z M177 726L178 725L186 731L194 735L204 738L221 739L222 740L235 740L236 741L250 741L251 742L265 742L266 743L281 743L283 745L283 783L279 794L273 800L265 804L195 804L190 802L181 794L177 785Z M334 720L345 704L350 699L356 695L364 692L659 692L665 694L673 699L681 708L689 722L688 723L669 723L668 724L599 725L598 726L424 726L423 725L384 725L383 724L335 723Z M177 517L184 497L195 476L214 447L223 435L226 433L228 434L240 434L241 435L295 437L296 438L378 440L379 441L422 441L423 442L643 441L644 440L676 440L677 439L747 437L748 436L781 435L782 434L796 434L798 433L813 453L833 485L841 502L847 522L849 542L850 543L850 556L851 557L851 613L850 614L850 631L849 632L847 665L846 666L846 673L843 688L837 700L829 708L818 714L808 715L807 716L768 718L767 719L714 721L695 692L685 682L673 675L658 671L364 671L350 675L339 681L333 686L325 696L312 717L308 721L255 719L254 718L208 715L195 709L186 700L181 691L178 680L176 658L175 657L175 646L174 645L173 616L172 615L172 557L173 556L174 533Z M817 419L824 397L828 389L833 385L838 384L869 384L878 387L882 392L883 395L883 409L881 414L876 418L825 429Z M141 392L146 386L153 384L186 384L190 385L195 389L198 395L206 419L198 429L195 429L190 427L181 426L176 424L167 423L147 418L142 414L140 409L140 395Z M235 408L251 361L274 304L290 272L303 253L312 244L319 239L327 235L340 231L361 228L362 227L368 227L369 226L394 224L395 223L434 221L435 220L454 220L455 219L531 218L532 219L569 219L570 220L604 221L605 222L616 222L617 223L627 223L628 224L654 226L690 233L707 241L723 257L735 276L749 304L770 356L788 410L787 411L741 413L740 414L665 416L664 417L629 417L628 418L454 419L453 418L398 418L397 417L357 417L356 416L282 414L281 413L236 411Z';

export const IconoAuto = ({ color }: { color: string }) => (
  <Svg width={32} height={32} viewBox="0 0 1024 1024">
    <Path
      d={TRAZO_AUTO_ORIGINAL}
      fill={color}
      fillRule="evenodd"
      stroke={color}
      strokeWidth={20}
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  </Svg>
);

export const IconoPaquete = ({ color }: { color: string }) => (
  <Svg {...base(color)}>
    <Path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
    <Path d="M12 22V12M3.3 7l8.7 5 8.7-5M7.5 4.27l9 5.15" />
  </Svg>
);

interface Props {
  cantidadViajes: number;
  cantidadPaquetes: number;
  onChange: (tipo: TipoActividadReservas) => void;
}

interface TarjetaProps {
  icono: 'auto' | 'paquete';
  titulo: string;
  cantidad: number;
  unidad: 'activos' | 'envíos';
  singular: string;
  onPress: () => void;
}

function TarjetaAcceso({ icono, titulo, cantidad, unidad, singular, onPress }: TarjetaProps) {
  const contador = `${cantidad} ${cantidad === 1 ? singular : unidad}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${titulo}, ${contador}. Abrir vista completa.`}
      accessibilityHint="Muestra la actividad, los filtros y el historial de esta categoría."
      onPress={onPress}
      style={({ pressed }) => [
        estilos.tarjeta,
        pressed && estilos.tarjetaPresionada,
      ]}
    >
      <LinearGradient
        colors={['#FFF6EE', '#FCEBDC']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={estilos.gradiente}
      >
        <View style={estilos.iconoCirculo}>
          {icono === 'auto' ? (
            <IconoAuto color="#C25000" />
          ) : (
            <IconoPaquete color="#C25000" />
          )}
        </View>

        <View style={estilos.textos}>
          <Text style={estilos.titulo} numberOfLines={2}>{titulo}</Text>
          <View style={estilos.contadorPill}>
            <Text style={estilos.contador}>{contador}</Text>
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

export function SelectorActividadReservas({ cantidadViajes, cantidadPaquetes, onChange }: Props) {
  return (
    <View style={estilos.contenedor}>
      <TarjetaAcceso
        icono="auto"
        titulo="Mis viajes"
        cantidad={cantidadViajes}
        unidad="activos"
        singular="activo"
        onPress={() => onChange('viajes')}
      />
      <TarjetaAcceso
        icono="paquete"
        titulo="Mis paquetes"
        cantidad={cantidadPaquetes}
        unidad="envíos"
        singular="envío"
        onPress={() => onChange('paquetes')}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    width: '100%',
    alignSelf: 'stretch',
    flexDirection: 'row',
    flexWrap: 'nowrap',
    alignItems: 'stretch',
    gap: 12,
  },
  tarjeta: {
    flex: 1,
    minWidth: 0,
    minHeight: 156,
    padding: 1,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F8DEC8',
    backgroundColor: '#FFF6EE',
    shadowColor: '#C25000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  tarjetaPresionada: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  gradiente: {
    flex: 1,
    minHeight: 152,
    width: '100%',
    alignSelf: 'stretch',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 18,
    overflow: 'hidden',
  },
  iconoCirculo: {
    width: 52,
    height: 52,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9999,
    borderWidth: 1.5,
    borderColor: '#C25000',
    backgroundColor: '#FCE7D6',
  },
  autoIcono: {
    width: 32,
    height: 32,
    tintColor: '#C25000',
  },
  textos: {
    width: '100%',
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  titulo: {
    color: '#111D36',
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  contadorPill: {
    maxWidth: '100%',
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 9999,
    backgroundColor: '#FCE7D6',
  },
  contador: {
    color: '#C25000',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
});
