import React, { useState } from 'react';
import {
  MapPin,
  PlusCircle,
  Edit3,
  Trash2,
  Navigation,
  Search,
  Users,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { useHospital } from '../../context/HospitalContext';
import { MasterLocation } from '../../types/hospital';
import { Modal } from '../common/Modal';
import { Badge } from '../common/Badge';
import { StatCard } from '../common/StatCard';

interface LocationMasterTabProps {
  onShowToast: (msg: string) => void;
}

export const LocationMasterTab: React.FC<LocationMasterTabProps> = ({ onShowToast }) => {
  const { locations, addLocation, updateLocation, deleteLocation, staff } = useHospital();

  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<MasterLocation | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    latitude: '12.971599',
    longitude: '77.594563',
    radiusMeters: '150',
    address: '',
    isActive: true,
  });

  const openAdd = () => {
    setEditing(null);
    setGpsError(null);
    setForm({
      name: '',
      code: '',
      latitude: '',
      longitude: '',
      radiusMeters: '150',
      address: '',
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const openEdit = (loc: MasterLocation) => {
    setEditing(loc);
    setGpsError(null);
    setForm({
      name: loc.name,
      code: loc.code || '',
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      radiusMeters: String(loc.radiusMeters),
      address: loc.address || '',
      isActive: loc.isActive,
    });
    setIsModalOpen(true);
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by this browser.');
      return;
    }
    setLocatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setLocatingGps(false);
      },
      (err) => {
        setGpsError(err.message || 'Unable to fetch current GPS coordinates.');
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    const lat = Number(form.latitude);
    const lng = Number(form.longitude);
    const rad = Math.round(Number(form.radiusMeters));

    if (!name) return;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setGpsError('Enter a valid Latitude between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setGpsError('Enter a valid Longitude between -180 and 180.');
      return;
    }
    if (!Number.isFinite(rad) || rad < 10) {
      setGpsError('Geofence radius must be at least 10 meters.');
      return;
    }

    const payload = {
      name,
      code: form.code.trim().toUpperCase() || undefined,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      radiusMeters: rad,
      address: form.address.trim() || undefined,
      isActive: form.isActive,
    };

    if (editing) {
      updateLocation(editing.id, payload);
      onShowToast(`Updated location "${name}" (${rad}m radius).`);
    } else {
      addLocation(payload);
      onShowToast(`Added location "${name}" (${rad}m radius).`);
    }
    setIsModalOpen(false);
  };

  const filtered = locations.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      (l.code || '').toLowerCase().includes(q) ||
      (l.address || '').toLowerCase().includes(q)
    );
  });

  const activeCount = locations.filter((l) => l.isActive).length;
  const totalTaggedStaff = staff.filter((s) => Boolean(s.assignedLocationId)).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Locations"
          value={locations.length}
          subtitle={`${activeCount} active geofence${activeCount === 1 ? '' : 's'}`}
          icon={MapPin}
          color="blue"
        />
        <StatCard
          title="Tagged Staff"
          value={totalTaggedStaff}
          subtitle={`of ${staff.length} staff members`}
          icon={Users}
          color="emerald"
        />
        <StatCard
          title="Avg Geofence Radius"
          value={`${
            locations.length > 0
              ? Math.round(locations.reduce((s, l) => s + l.radiusMeters, 0) / locations.length)
              : 0
          } m`}
          subtitle="inside-premises punch zone"
          icon={Compass}
          color="purple"
        />
      </div>

      <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search location name, code, address..."
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white text-xs font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          Add Location
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider text-[11px]">
              <tr>
                <th className="py-3 px-3 w-12 text-center">S.No</th>
                <th className="py-3 px-4">Location Name</th>
                <th className="py-3 px-4">Latitude</th>
                <th className="py-3 px-4">Longitude</th>
                <th className="py-3 px-4 text-center">Radius</th>
                <th className="py-3 px-4 text-center">Tagged Staff</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-zinc-500">
                    No locations found. Click &ldquo;Add Location&rdquo; to configure a geofenced punch zone.
                  </td>
                </tr>
              ) : (
                filtered.map((loc, idx) => {
                  const taggedCount = staff.filter((s) => s.assignedLocationId === loc.id).length;
                  return (
                    <tr key={loc.id} className="hover:bg-zinc-50/80 dark:hover:bg-zinc-900/50">
                      <td className="py-3 px-3 text-center text-zinc-500 tabular-nums">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-zinc-900 dark:text-white">{loc.name}</p>
                          {loc.code && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                              {loc.code}
                            </span>
                          )}
                        </div>
                        {loc.address && (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">{loc.address}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                        {loc.latitude.toFixed(6)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                        {loc.longitude.toFixed(6)}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <Badge variant="info" size="sm">
                          {loc.radiusMeters} m
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-center tabular-nums font-medium text-zinc-700 dark:text-zinc-300">
                        {taggedCount}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <Badge variant={loc.isActive ? 'success' : 'neutral'} size="sm">
                          {loc.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(loc)}
                            className="px-2.5 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete location "${loc.name}"? Tagged staff will be untagged.`)) {
                                deleteLocation(loc.id);
                                onShowToast(`Deleted location "${loc.name}".`);
                              }
                            }}
                            className="px-2 py-1.5 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-[11px] inline-flex items-center"
                            title="Delete Location"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Location Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? `Edit Location · ${editing.name}` : 'Add Master Location'}
        subtitle="Configure GPS coordinates and geofence radius (in meters) for inside-premises staff attendance."
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Location Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Main Hospital Campus"
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Location Code
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. LOC-MAIN"
                className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono uppercase text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                GPS Geofence Coordinates
              </span>
              <button
                type="button"
                disabled={locatingGps}
                onClick={handleUseCurrentGps}
                className="px-3 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 text-[11px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Navigation className="w-3.5 h-3.5" />
                {locatingGps ? 'Fetching GPS...' : 'Use Current GPS'}
              </button>
            </div>

            {gpsError && (
              <div className="px-3 py-2 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-[11px]">
                {gpsError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Latitude <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.latitude}
                  onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                  placeholder="12.971599"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Longitude <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.longitude}
                  onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                  placeholder="77.594563"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-mono tabular-nums text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Radius (meters) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min={10}
                  step={5}
                  required
                  value={form.radiusMeters}
                  onChange={(e) => setForm({ ...form, radiusMeters: e.target.value })}
                  placeholder="150"
                  className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md font-semibold tabular-nums text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Address / Landmark Note
            </label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Building, gate number, or street address..."
              className="w-full px-3 py-2 bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <label className="inline-flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="rounded text-blue-600"
            />
            Active (available for staff tagging &amp; geofence validation)
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-gradient-to-br from-blue-500 to-blue-600 hover:opacity-90 text-white font-medium inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              {editing ? 'Update Location' : 'Save Location'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
