import {useState,useRef} from 'react'
import {FaDownload} from 'react-icons/fa'
import {useData,title,details,timestamp,cancel} from '../../api'


const Invoices = () => {
  const tableRef = useRef(null)
  const [cursor,setCursor]=useState('')
  const {data,error,loading,refresh}=useData('signals'+cursor)
  const [status,setStatus]=useState(new URLSearchParams(location.search).get('status') || 'all')
  const items=data?.items.filter(s=>status==='all'||s.status===status||(status==='resolved'&&['won','lost'].includes(s.status)))
  const exportToPDF = async () => {
    try {
    const [{default:jsPDF},{default:html2canvas}]=await Promise.all([import('jspdf'),import('html2canvas')])
    const input = tableRef.current;
    const canvas=await html2canvas(input,{scale:1,width:input.scrollWidth})
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 190;
      const pageHeight = 277;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 10;
      
      pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      while (heightLeft > 0) {
        position = 10 + heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      pdf.save('signals.pdf');
    } catch {alert('Export failed')}
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-gray-800">Signal history</h1>
        <button disabled={!items?.length} onClick={exportToPDF} className="bg-gray-50 text-gray-600 px-4 py-2 rounded-lg flex items-center hover:bg-gray-100">
          <FaDownload className="mr-2" /> Export
        </button>
      </div>
      <div className="row historyTools"><select aria-label="Filter this page" value={status} onChange={e=>setStatus(e.target.value)}>
        {['all','pending','resolved','won','lost','cancelled'].map(k=><option key={k} value={k}>{k.toUpperCase()} · current page</option>)}
      </select>
      {error || (loading?'Loading…':!items?.length?'No matching signals on this page.':'')}
      <button onClick={()=>cursor?setCursor(''):refresh()}>{cursor?'Latest':'Refresh'}</button>
      {data?.more && <button onClick={()=>setCursor('?before='+data.items.at(-1)._id)}> · Older</button>}
      </div>
      <div ref={tableRef} className="bg-white rounded-xl shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Stock / Direction</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Created</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Entry / Outcome</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Status</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Expiry</th>
              <th className="px-6 py-4 text-left text-sm font-medium text-gray-500">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {items?.map((invoice) => (
              <tr key={invoice._id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-medium text-blue-600">{title(invoice)}</td>
                <td className="px-6 py-4 text-sm text-gray-700">{timestamp(invoice.createdAt)}</td>
                <td className="px-6 py-4 text-sm text-gray-700">{details(invoice)}</td>
                <td className="px-6 py-4 text-sm text-gray-700">{invoice.status}</td>
                <td className="px-6 py-4 text-sm text-gray-700">{timestamp(invoice.expiresAt)}</td>
                <td className="px-6 py-4 text-sm text-gray-700">{invoice.status==='pending' && Date.parse(invoice.expiresAt)>Date.now() ? <button onClick={()=>cancel(invoice,refresh)}>Cancel</button> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Invoices;
