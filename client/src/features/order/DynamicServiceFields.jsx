import React from 'react';
import { useOrder } from './OrderContext';
import AntarBarangFields from './fields/AntarBarangFields';
import TitipBeliFields from './fields/TitipBeliFields';
import CleaningRumahFields from './fields/CleaningRumahFields';
import CleaningTandonFields from './fields/CleaningTandonFields';

export default function DynamicServiceFields() {
  const { serviceType, serviceDetails, updateServiceDetail } = useOrder();

  return (
    <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5">
      {serviceType === 'antar_barang' && (
        <AntarBarangFields details={serviceDetails} onChange={updateServiceDetail} />
      )}
      {serviceType === 'titip_beli' && (
        <TitipBeliFields details={serviceDetails} onChange={updateServiceDetail} />
      )}
      {serviceType === 'cleaning_rumah' && (
        <CleaningRumahFields details={serviceDetails} onChange={updateServiceDetail} />
      )}
      {serviceType === 'cleaning_tandon' && (
        <CleaningTandonFields details={serviceDetails} onChange={updateServiceDetail} />
      )}
    </div>
  );
}
