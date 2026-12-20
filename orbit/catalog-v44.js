// CelesTrak GP/OMM fields are preserved; no five-character TLE ID conversion.
const catalogKeys = new Set(['planet', 'starlink', 'rocketlab']);
const isCatalog = key => catalogKeys.has(key);
const gpFields = ['OBJECT_NAME','NORAD_CAT_ID','EPOCH','MEAN_MOTION','ECCENTRICITY','INCLINATION','RA_OF_ASC_NODE','ARG_OF_PERICENTER','MEAN_ANOMALY','BSTAR','MEAN_MOTION_DOT','MEAN_MOTION_DDOT'];
function catalogRows(key) {
  const rows = feeds[key]?.data || (key === 'rocketlab' ? initialElectronRows : []);
  return key === 'rocketlab' ? rows.map(row=>row[1]==='63027'?['BlackSky Gen-3 1 (GLOBAL-31)',...row.slice(1)]:row) : rows;
}
function catalogView(key, targetId) {
  const rows = catalogRows(key);
  const sample = key==='starlink' && rows.length>120
    ? Array.from({length:120},(_,i)=>rows[Math.floor(i*rows.length/120)]) : rows;
  const target = rows.find(row=>row[1]===targetId);
  const selected = target ? [target,...sample.filter(row=>row!==target)].slice(0,key==='starlink'?120:Infinity) : sample;
  const list = [];
  for (const row of selected) {
    try {
      const omm = Object.fromEntries(gpFields.map((field,i)=>[field,row[i]]));
      omm.EPOCH = /(?:Z|[+-]\d{2}:?\d{2})$/.test(omm.EPOCH)?omm.EPOCH:omm.EPOCH+'Z';
      const rec = S.json2satrec(omm);
      if (!rec.error && Number.isFinite(rec.no) && rec.no>0 && Number.isFinite(rec.jdsatepoch))
        list.push({name:row[0],rec,kind:0});
    } catch { /* Reject invalid entries without harming the rest of the catalogue. */ }
  }
  const ok=installList(list,feeds[key]?'CelesTrak':'內建快照');
  if(ok&&target)select(target[0]);
  return ok;
}
const initialElectronRows = [["GLOBAL-31", "63027", "2026-12-19T06:03:29.690208", 15.38216947, 0.0006721, 58.9978, 288.2963, 18.5185, 341.6134, 0.00014237, 5.074e-05, 0]];
