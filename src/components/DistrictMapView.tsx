import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { DEPARTMENTS } from '../data/demoDataset';
import { calculateDistrictAnalytics, DistrictAnalyticsMetric } from '../lib/analyticsEngine';
import { DepartmentCode, GrievanceRecord, RootCauseCluster } from '../types/grievance';

interface DistrictMapViewProps {
  grievances: GrievanceRecord[];
  rootCauses: RootCauseCluster[];
  selectedDistrictId: string | null;
  onSelectDistrict: (districtId: string) => void;
  onInspectCluster: (clusterId: string) => void;
}

type MapMode = 'distribution' | 'hotspots' | 'emerging' | 'heatmap';

export function DistrictMapView({
  grievances,
  rootCauses,
  selectedDistrictId,
  onSelectDistrict,
  onInspectCluster,
}: DistrictMapViewProps) {
  const [deptFilter, setDeptFilter] = useState<DepartmentCode | 'ALL'>('ALL');
  const [timeframeDays, setTimeframeDays] = useState<number>(0); // 0 = all 6 months
  const [mapMode, setMapMode] = useState<MapMode>('hotspots');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const districtStats = useMemo(
    () => calculateDistrictAnalytics(grievances, rootCauses, deptFilter, timeframeDays),
    [grievances, rootCauses, deptFilter, timeframeDays],
  );

  const activeDistrict: DistrictAnalyticsMetric | null =
    districtStats.find((d) => d.districtId === selectedDistrictId) ?? districtStats[0] ?? null;

  const districtClusters = useMemo(() => {
    if (!activeDistrict) return [];
    return rootCauses.filter((c) => c.districtId === activeDistrict.districtId);
  }, [activeDistrict, rootCauses]);

  // Mount Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [23.45, 78.2],
      zoom: 6,
      minZoom: 5,
      maxZoom: 10,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors · Synthetic MP Demo Coordinates',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update Leaflet markers & heatmap overlays whenever filters/mode change
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const d of districtStats) {
      const isSelected = activeDistrict?.districtId === d.districtId;

      if (mapMode === 'heatmap') {
        // Layered radial intensity rings for synthetic heatmap visualization
        const intensity = Math.max(1, d.repeatCount * 2 + d.total);
        const outerRadius = 18000 + intensity * 4500;
        const innerRadius = 8000 + intensity * 2200;
        const heatColor = d.repeatCount >= 4 ? '#B91C1C' : d.repeatCount >= 2 ? '#D97706' : '#1E4E79';

        L.circle([d.lat, d.lng], {
          radius: outerRadius,
          color: 'transparent',
          fillColor: heatColor,
          fillOpacity: 0.18,
          interactive: false,
        }).addTo(group);

        const core = L.circle([d.lat, d.lng], {
          radius: innerRadius,
          color: isSelected ? '#0F294A' : heatColor,
          weight: isSelected ? 2.5 : 1,
          fillColor: heatColor,
          fillOpacity: 0.42,
        }).addTo(group);

        core.bindTooltip(`${d.districtName}: ${d.total} total, ${d.repeatCount} repeat`, {
          direction: 'top',
        });
        core.on('click', () => onSelectDistrict(d.districtId));
      } else {
        let radius = 8 + d.total * 2.1;
        let fillColor = '#0F294A';

        if (mapMode === 'hotspots') {
          radius = 7 + d.repeatCount * 3.4;
          fillColor = d.repeatCount >= 4 ? '#B91C1C' : d.repeatCount >= 2 ? '#C25E00' : '#1E4E79';
        } else if (mapMode === 'emerging') {
          radius = d.trendStatus === 'Emerging Hotspot' ? 18 : d.trendStatus === 'Recurring Watch' ? 13 : 8;
          fillColor =
            d.trendStatus === 'Emerging Hotspot'
              ? '#B91C1C'
              : d.trendStatus === 'Recurring Watch'
              ? '#D97706'
              : '#15803D';
        }

        const marker = L.circleMarker([d.lat, d.lng], {
          radius: Math.min(26, Math.max(7, radius)),
          color: isSelected ? '#0F172A' : '#FFFFFF',
          weight: isSelected ? 3 : 1.5,
          fillColor,
          fillOpacity: 0.82,
        }).addTo(group);

        marker.bindTooltip(
          `${d.districtName} (${d.division} Div.) — Total: ${d.total}, Repeat: ${d.repeatCount} (${d.repeatRate}%)`,
          { direction: 'top' },
        );
        marker.on('click', () => onSelectDistrict(d.districtId));
      }
    }
  }, [districtStats, mapMode, activeDistrict?.districtId, onSelectDistrict]);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Interactive Madhya Pradesh OpenStreetMap · Synthetic Demonstration Locations &amp; Counts (Not Official Statistics)
          </p>
          <h2 className="mt-1 text-2xl font-display font-bold text-[#0F294A] tracking-tight">
            District-Wise Spatial Analytics
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter map by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value as DepartmentCode | 'ALL')}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
          >
            <option value="ALL">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d.code} value={d.code}>
                {d.shortName}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter map by time window"
            value={timeframeDays}
            onChange={(e) => setTimeframeDays(Number(e.target.value))}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800"
          >
            <option value={0}>All 6 Months (Jun–Nov 2026)</option>
            <option value={90}>Last 90 Days</option>
            <option value={45}>Last 45 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>
        </div>
      </div>

      {/* Map Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md">
          {(
            [
              ['hotspots', 'Repeat Hotspots'],
              ['distribution', 'Grievance Distribution'],
              ['emerging', 'Emerging Trend Areas'],
              ['heatmap', 'Density Heatmap'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMapMode(mode)}
              className={`px-3 py-1.5 text-xs rounded transition-colors whitespace-nowrap ${
                mapMode === mode
                  ? 'bg-white text-[#0F294A] font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C] inline-block" aria-hidden="true" />
            High Repeat / Hotspot
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D97706] inline-block" aria-hidden="true" />
            Recurring Watch
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803D] inline-block" aria-hidden="true" />
            Stable
          </span>
        </div>
      </div>

      {/* Map + District Intelligence Side Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div
            ref={mapContainerRef}
            data-testid="mp-leaflet-map"
            aria-label="Interactive Madhya Pradesh District Grievance Map"
            className="w-full h-[460px]"
          />
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>Click any district marker to inspect department breakdown and root-cause clusters.</span>
            <span>Coordinates represent synthetic district centers for demonstration only.</span>
          </div>
        </section>

        {/* District Intelligence Drawer */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-5">
          {!activeDistrict ? (
            <div className="text-xs text-slate-500 py-8 text-center">Select a district on the map.</div>
          ) : (
            <>
              <div className="space-y-4">
                <div className="pb-3 border-b border-slate-200">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{activeDistrict.division} Division</span>
                    <span
                      className={`font-semibold ${
                        activeDistrict.trendStatus === 'Emerging Hotspot'
                          ? 'text-red-700'
                          : activeDistrict.trendStatus === 'Recurring Watch'
                          ? 'text-[#C25E00]'
                          : 'text-[#15803D]'
                      }`}
                    >
                      {activeDistrict.trendStatus}
                    </span>
                  </div>
                  <h3 className="mt-1 text-xl font-display font-bold text-[#0F294A]">
                    {activeDistrict.districtName} District
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Total Grievances</div>
                    <div className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900">
                      {activeDistrict.total}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Repeat Share</div>
                    <div className="mt-1 text-2xl font-bold font-mono-tabular text-[#C25E00]">
                      {activeDistrict.repeatRate}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Pending / Active</div>
                    <div className="mt-1 text-lg font-bold font-mono-tabular text-slate-800">
                      {activeDistrict.pendingOrOpen}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Reopened Tickets</div>
                    <div className="mt-1 text-lg font-bold font-mono-tabular text-red-700">
                      {activeDistrict.reopenedCount}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 text-xs space-y-1">
                  <div className="text-slate-500">Primary Bottleneck Department</div>
                  <div className="font-semibold text-slate-900">{activeDistrict.topDepartment}</div>
                </div>

                <div className="pt-3 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-700 mb-2">
                    Root-Cause Hypotheses in {activeDistrict.districtName} ({districtClusters.length})
                  </div>
                  {districtClusters.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No active multi-complaint root-cause cluster flagged in this district under current dataset.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {districtClusters.map((c) => (
                        <li key={c.id} className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs">
                          <div className="font-semibold text-slate-900">{c.title}</div>
                          <div className="mt-0.5 text-slate-500">
                            {c.localityCluster} · {c.relatedComplaintCount} complaints
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectCluster(c.id)}
                            className="mt-2 text-xs font-semibold text-[#0F294A] hover:underline"
                          >
                            Inspect Cluster {c.id}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500">
                Synthetic demonstration district data · Aggregated at block/cluster level only.
              </div>
            </>
          )}
        </section>
      </div>

      {/* Ranked District Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-display font-semibold text-slate-900">
            All 12 Demonstration Districts — Comparative Breakdown
          </h3>
          <span className="text-xs text-slate-500">Click a district row to focus details</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-2.5 px-4">District</th>
                <th className="py-2.5 px-4">Division</th>
                <th className="py-2.5 px-4 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Resolved</th>
                <th className="py-2.5 px-4 text-right">Repeat</th>
                <th className="py-2.5 px-4 text-right">Repeat %</th>
                <th className="py-2.5 px-4">Primary Department</th>
                <th className="py-2.5 px-4">Trend Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {districtStats.map((d) => {
                const isSelected = activeDistrict?.districtId === d.districtId;
                return (
                  <tr
                    key={d.districtId}
                    className={`transition-colors ${isSelected ? 'bg-[#0F294A]/5' : 'hover:bg-slate-50'}`}
                  >
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectDistrict(d.districtId)}
                        className="font-semibold text-[#0F294A] hover:underline text-left"
                      >
                        {d.districtName}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{d.division}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-slate-900">{d.total}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-[#15803D]">{d.resolved}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-[#C25E00]">{d.repeatCount}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-800">{d.repeatRate}%</td>
                    <td className="py-2.5 px-4 text-slate-700">{d.topDepartment}</td>
                    <td className="py-2.5 px-4 font-semibold">
                      <span
                        className={
                          d.trendStatus === 'Emerging Hotspot'
                            ? 'text-red-700'
                            : d.trendStatus === 'Recurring Watch'
                            ? 'text-[#C25E00]'
                            : 'text-[#15803D]'
                        }
                      >
                        {d.trendStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
