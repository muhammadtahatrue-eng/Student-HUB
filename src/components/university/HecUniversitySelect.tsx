import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Building2,
  Search,
  Check,
  ChevronDown,
  ShieldCheck,
  Plus,
  X,
  AlertCircle,
  MapPin
} from 'lucide-react';
import { University } from '../../types/index.ts';
import { getAllHecUniversities, registerCustomUniversity } from '../../lib/universityStore.ts';

interface HecUniversitySelectProps {
  value: string;
  onChange: (
    universityName: string,
    universityId?: string,
    isCustom?: boolean,
    details?: { name: string; city?: string; province?: string; sector?: 'Public' | 'Private' }
  ) => void;
  placeholder?: string;
  label?: string;
  required?: boolean;
  className?: string;
  allowCustom?: boolean;
  studentId?: string;
}

export const HecUniversitySelect: React.FC<HecUniversitySelectProps> = ({
  value,
  onChange,
  placeholder = 'Select HEC-recognized university or institution',
  label,
  required = false,
  className = '',
  allowCustom = true,
  studentId
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState<'All' | 'Public' | 'Private'>('All');
  const [provinceFilter, setProvinceFilter] = useState<string>('All');

  // Custom university creation modal state
  const [isCustomFormOpen, setIsCustomFormOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCity, setCustomCity] = useState('');
  const [customProvince, setCustomProvince] = useState('Punjab');
  const [customSector, setCustomSector] = useState<'Public' | 'Private'>('Public');
  const [customError, setCustomError] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input when opening
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const allUniversities = useMemo(() => getAllHecUniversities(), [isOpen, isCustomFormOpen]);

  const selectedUni = useMemo(() => {
    if (!value) return null;
    const clean = value.toLowerCase().trim();
    return (
      allUniversities.find(
        u =>
          u.name.toLowerCase() === clean ||
          u.shortName.toLowerCase() === clean ||
          u.id.toLowerCase() === clean
      ) || null
    );
  }, [value, allUniversities]);

  const filteredUniversities = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return allUniversities.filter(u => {
      if (sectorFilter !== 'All' && u.sector !== sectorFilter) return false;
      if (provinceFilter !== 'All' && u.province !== provinceFilter) return false;

      if (!q) return true;
      const matchName = u.name.toLowerCase().includes(q);
      const matchShort = u.shortName.toLowerCase().includes(q);
      const matchCity = (u.city || '').toLowerCase().includes(q);
      const matchLoc = (u.location || '').toLowerCase().includes(q);
      const matchProvince = (u.province || '').toLowerCase().includes(q);

      return matchName || matchShort || matchCity || matchLoc || matchProvince;
    });
  }, [allUniversities, searchQuery, sectorFilter, provinceFilter]);

  const handleSelect = (uni: University) => {
    onChange(uni.name, uni.id, uni.isCustom, {
      name: uni.name,
      city: uni.city,
      province: uni.province,
      sector: uni.sector
    });
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      setCustomError('Institution name is required.');
      return;
    }

    try {
      const created = registerCustomUniversity({
        name: customName.trim(),
        city: customCity.trim() || 'Pakistan',
        province: customProvince,
        sector: customSector,
        studentId
      });

      onChange(created.name, created.id, true, {
        name: created.name,
        city: created.city,
        province: created.province,
        sector: created.sector
      });

      setIsCustomFormOpen(false);
      setIsOpen(false);
      setCustomName('');
      setCustomCity('');
      setCustomError(null);
    } catch {
      setCustomError('Could not register institution. Please try again.');
    }
  };

  const provinces = ['All', 'Islamabad', 'Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Azad Jammu & Kashmir', 'Gilgit-Baltistan'];

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-[14px] font-medium text-[#EEF3FA] mb-2 flex items-center justify-between gap-2 flex-wrap">
          <span className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#8C9BB3]" />
            <span>{label}</span>
          </span>
          <span className="text-[13px] text-[#8C9BB3] inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8C9BB3]" />
            <span>HEC directory</span>
          </span>
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full min-h-[44px] px-3.5 py-2.5 bg-[#162033] hover:border-white/[0.16] border border-white/[0.08] focus:border-[#38E1F2] rounded-[10px] text-left text-[15px] transition-colors flex items-center justify-between gap-2.5 cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-[8px] bg-[#101826] border border-white/[0.08] flex items-center justify-center text-[#8C9BB3] shrink-0">
            <Building2 className="w-4 h-4" />
          </div>

          {selectedUni ? (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-[#EEF3FA] truncate">
                  {selectedUni.name}
                </span>
                {selectedUni.shortName && (
                  <span className="text-[13px] text-[#8C9BB3]">
                    ({selectedUni.shortName})
                  </span>
                )}
              </div>
              <span className="text-[13px] text-[#8C9BB3] block truncate">
                {selectedUni.location || selectedUni.city} · {selectedUni.sector || 'HEC Institution'}
              </span>
            </div>
          ) : value ? (
            <div className="min-w-0 flex-1">
              <span className="font-medium text-[#EEF3FA] truncate block">{value}</span>
              <span className="text-[13px] text-[#8C9BB3]">Custom institution</span>
            </div>
          ) : (
            <span className="text-[#8C9BB3] truncate">{placeholder}</span>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-[#8C9BB3] transition-transform shrink-0 ${
            isOpen ? 'rotate-180 text-[#EEF3FA]' : ''
          }`}
        />
      </button>

      {/* Hidden input for form validation */}
      {required && (
        <input
          type="text"
          value={value}
          readOnly
          required
          className="opacity-0 absolute pointer-events-none h-0 w-0"
        />
      )}

      {/* Dropdown Panel */}
      {isOpen && (
        <div className="absolute z-50 left-0 right-0 mt-2 bg-[#101826] border border-white/[0.16] rounded-[14px] shadow-[0_24px_56px_rgba(0,0,0,0.85)] overflow-hidden font-outfit">
          {/* Search Bar */}
          <div className="p-3 border-b border-white/[0.08]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8C9BB3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search by institution name, acronym, or city"
                className="w-full min-h-[44px] pl-10 pr-9 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[#EEF3FA] placeholder-[#8C9BB3] text-[14px] focus:outline-none focus:border-[#38E1F2]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear university search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C9BB3] hover:text-[#EEF3FA] cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5 mt-3 text-[13px]">
              {(['All', 'Public', 'Private'] as const).map(sec => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSectorFilter(sec)}
                  className={`h-8 px-2.5 rounded-[8px] border font-medium transition-colors cursor-pointer ${
                    sectorFilter === sec
                      ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                      : 'bg-[#162033] text-[#8C9BB3] border-white/[0.08] hover:text-[#EEF3FA]'
                  }`}
                >
                  {sec === 'All' ? 'All sectors' : sec}
                </button>
              ))}

              {provinces.slice(0, 5).map(prov => (
                <button
                  key={prov}
                  type="button"
                  onClick={() => setProvinceFilter(prov)}
                  className={`h-8 px-2.5 rounded-[8px] border transition-colors cursor-pointer ${
                    provinceFilter === prov
                      ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA] font-medium'
                      : 'bg-transparent border-white/[0.08] text-[#8C9BB3] hover:text-[#EEF3FA]'
                  }`}
                >
                  {prov === 'All' ? 'All regions' : prov}
                </button>
              ))}
            </div>
          </div>

          {/* List of Universities */}
          <div className="max-h-60 overflow-y-auto p-2 space-y-1">
            {filteredUniversities.length === 0 ? (
              <div className="py-6 px-4 text-center">
                <Building2 className="w-7 h-7 text-[#8C9BB3] mx-auto mb-2" />
                <p className="text-[15px] font-medium text-[#EEF3FA]">No matching institution found</p>
                <p className="text-[14px] text-[#8C9BB3] mt-1 max-w-xs mx-auto">
                  Add a custom college or university below if yours is not listed.
                </p>
                {allowCustom && (
                  <button
                    type="button"
                    onClick={() => setIsCustomFormOpen(true)}
                    className="mt-3 h-10 px-4 bg-[#162033] hover:border-white/[0.16] text-[#EEF3FA] border border-white/[0.08] rounded-[10px] text-[14px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add custom institution</span>
                  </button>
                )}
              </div>
            ) : (
              filteredUniversities.map(uni => {
                const isSelected =
                  selectedUni?.id === uni.id ||
                  value.toLowerCase().trim() === uni.name.toLowerCase().trim();

                return (
                  <button
                    key={uni.id}
                    type="button"
                    onClick={() => handleSelect(uni)}
                    className={`w-full text-left p-3 rounded-[10px] transition-colors cursor-pointer flex items-center justify-between gap-3 border ${
                      isSelected
                        ? 'bg-[#162033] border-white/[0.16] text-[#EEF3FA]'
                        : 'bg-transparent border-transparent hover:bg-[#162033] text-[#EEF3FA]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-0.5">
                        <span className="font-medium text-[14px] leading-snug">
                          {uni.name}
                        </span>
                        {uni.shortName && (
                          <span className="text-[13px] text-[#8C9BB3]">
                            · {uni.shortName}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[13px] text-[#8C9BB3] truncate">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{uni.city || uni.location}</span>
                        </span>
                        {uni.sector && <span>· {uni.sector}</span>}
                        {uni.hecRecognized && <span>· HEC verified</span>}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isSelected && (
                        <span className="w-6 h-6 rounded-full bg-[#EEF3FA] text-[#0A1019] flex items-center justify-center">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Action */}
          {allowCustom && (
            <div className="p-3 border-t border-white/[0.08] bg-[#101826] flex items-center justify-between gap-2">
              <span className="text-[13px] text-[#8C9BB3]">
                Not on the list?
              </span>
              <button
                type="button"
                onClick={() => setIsCustomFormOpen(true)}
                className="text-[14px] font-medium text-[#EEF3FA] hover:text-[#38E1F2] transition-colors inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add custom institution</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Custom Institution Modal Flow */}
      {isCustomFormOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md font-outfit">
          <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#101826] border border-white/[0.16] rounded-t-[14px] sm:rounded-[14px] shadow-2xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#EEF3FA]">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-semibold text-[18px] tracking-[-0.02em]">
                  Add custom institution
                </h3>
                <p className="text-[14px] text-[#8C9BB3] mt-0.5">
                  Register an unlisted college or university
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsCustomFormOpen(false);
                  setCustomError(null);
                }}
                aria-label="Close modal"
                className="min-w-[40px] min-h-[40px] p-2 text-[#8C9BB3] hover:text-[#EEF3FA] rounded-[10px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {customError && (
              <div className="p-3 mb-4 bg-[#162033] border border-white/[0.16] text-[#EEF3FA] rounded-[10px] text-[14px] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{customError}</span>
              </div>
            )}

            <form onSubmit={handleCreateCustom} className="space-y-4">
              <div>
                <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                  Full institution or college name
                </label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder="e.g. Government Postgraduate College Sialkot"
                  className="w-full min-h-[44px] px-3.5 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[15px] text-[#EEF3FA] placeholder-[#8C9BB3] focus:outline-none focus:border-[#38E1F2]"
                />
              </div>

              <div>
                <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                  City or district
                </label>
                <input
                  type="text"
                  value={customCity}
                  onChange={e => setCustomCity(e.target.value)}
                  placeholder="e.g. Sialkot, Rawalpindi"
                  className="w-full min-h-[44px] px-3.5 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[15px] text-[#EEF3FA] placeholder-[#8C9BB3] focus:outline-none focus:border-[#38E1F2]"
                />
              </div>

              <div>
                <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                  Province or region
                </label>
                <select
                  value={customProvince}
                  onChange={e => setCustomProvince(e.target.value)}
                  className="w-full min-h-[44px] px-3 bg-[#162033] border border-white/[0.08] rounded-[10px] text-[15px] text-[#EEF3FA] focus:outline-none focus:border-[#38E1F2]"
                >
                  <option value="Punjab">Punjab</option>
                  <option value="Sindh">Sindh</option>
                  <option value="Islamabad">Islamabad (ICT)</option>
                  <option value="Khyber Pakhtunkhwa">Khyber Pakhtunkhwa</option>
                  <option value="Balochistan">Balochistan</option>
                  <option value="Azad Jammu & Kashmir">AJK</option>
                  <option value="Gilgit-Baltistan">Gilgit-Baltistan</option>
                </select>
              </div>

              <div>
                <label className="block text-[14px] font-medium text-[#EEF3FA] mb-1.5">
                  Sector
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Public', 'Private'] as const).map(sec => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setCustomSector(sec)}
                      className={`min-h-[44px] px-3 rounded-[10px] border text-[14px] font-medium transition-colors cursor-pointer ${
                        customSector === sec
                          ? 'bg-[#EEF3FA] text-[#0A1019] border-[#EEF3FA]'
                          : 'bg-[#162033] text-[#8C9BB3] border-white/[0.08] hover:text-[#EEF3FA]'
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsCustomFormOpen(false)}
                  className="flex-1 min-h-[44px] px-4 border border-white/[0.16] hover:bg-[#162033] text-[#EEF3FA] rounded-[10px] text-[15px] font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 bg-[#38E1F2] hover:brightness-105 text-[#04222A] font-semibold rounded-[10px] text-[15px] transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Save institution</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
