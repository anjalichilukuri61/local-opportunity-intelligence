import React, { useState, useEffect } from 'react';
import { MapPin, Calendar, Clock, Bookmark, ExternalLink, AlertTriangle, Building2 } from 'lucide-react';
import { formatDate, isDeadlineNear, isDeadlinePassed } from '../utils/helpers';
import { calculateMatchScore, getScoreColor } from '../utils/matchScore';
import { getCachedProfile } from '../hooks/useProfile';
import bookmarkService from '../services/bookmarkService';
import applicationService from '../services/applicationService';
import { invalidate } from '../utils/queryCache';

// What a save or an application changes in other lists
const refreshRelated = () => invalidate('/bookmarks', '/applications', '/opportunities/trending', '/opportunities/recommended');

const OpportunityCard = ({ opportunity, onBookmarkChange, onApplicationChange }) => {
  const [isBookmarked, setIsBookmarked] = useState(opportunity.isBookmarked || false);
  const [isApplied,    setIsApplied]    = useState(opportunity.isApplied    || false);
  const [loading,      setLoading]      = useState(false);
  const [matchScore,   setMatchScore]   = useState(null);

  // ── Clean a string: strip html + entities + urls ──────────
  const c = (str) => {
    if (!str) return '';
    return str
      .replace(/<[^>]*>/g, ' ')
      .replace(/&[a-z]+;/gi, ' ')
      .replace(/&#x?[0-9a-f]+;/gi, ' ')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/\{\{[^}]+\}\}/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // ── Hard 100-char truncate ────────────────────────────────
  const trunc = (str, n = 100) => {
    const s = c(str);
    return s.length > n ? s.slice(0, n) + '…' : s;
  };

  const title    = trunc(opportunity.title || 'Untitled', 65);
  const org      = trunc(opportunity.organization || opportunity.company || 'Unknown', 40);
  const location = trunc(opportunity.location || 'Remote', 40);
  const category = opportunity.category || opportunity.type || 'Job';
  const deadline = opportunity.deadline || opportunity.date || null;
  const desc     = trunc(opportunity.description || '', 100);

  const rawLink  = opportunity.applyUrl || opportunity.sourceUrl || opportunity.url || '';
  const link     = rawLink.startsWith('http')
    ? rawLink
    : `https://www.google.com/search?q=${encodeURIComponent(c(opportunity.title || '') + ' ' + c(opportunity.organization || ''))}`;

  const deadlinePassed = isDeadlinePassed(deadline);
  const deadlineNear   = !deadlinePassed && isDeadlineNear(deadline);

  const CATS = {
    job:         { bg:'#dbeafe', text:'#1d4ed8', emoji:'💼', label:'Job'         },
    internship:  { bg:'#ede9fe', text:'#6d28d9', emoji:'🎓', label:'Internship'  },
    event:       { bg:'#dcfce7', text:'#15803d', emoji:'💻', label:'Hackathon'   },
    training:    { bg:'#ffedd5', text:'#c2410c', emoji:'🛠',  label:'Workshop'    },
    scholarship: { bg:'#fef9c3', text:'#a16207', emoji:'🏆', label:'Scholarship' },
  };
  const cat = CATS[category.toLowerCase()] || { bg:'#f3f4f6', text:'#374151', emoji:'📌', label: category };

  useEffect(() => {
    try {
      const profile = getCachedProfile();
      if (profile) {
        const s = calculateMatchScore(opportunity, profile);
        if (s !== null) setMatchScore(s);
      }
    } catch {}
  }, []);

  const handleBookmark = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (loading) return;
    setLoading(true);
    try {
      if (isBookmarked) {
        await bookmarkService.removeBookmark(opportunity._id);
        setIsBookmarked(false);
      } else {
        await bookmarkService.addBookmark(opportunity._id);
        setIsBookmarked(true);
      }
      refreshRelated();
      onBookmarkChange?.(opportunity._id, !isBookmarked);
    } catch {}
    finally { setLoading(false); }
  };

  const handleApply = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (loading || isApplied) return;
    setLoading(true);
    try {
      await applicationService.apply(opportunity._id);
      setIsApplied(true);
      refreshRelated();
      onApplicationChange?.(opportunity._id, true);
    } catch {}
    finally { setLoading(false); }
  };

  const scoreInfo = matchScore !== null ? getScoreColor(matchScore) : null;

  return (
    <div style={{
      background:'white', borderRadius:14, border:'1px solid #e5e7eb',
      boxShadow:'0 1px 4px rgba(0,0,0,0.06)', padding:16,
      display:'flex', flexDirection:'column', gap:8,
      transition:'box-shadow 0.2s,transform 0.2s',
    }}
      onMouseEnter={e=>{e.currentTarget.style.boxShadow='0 4px 16px rgba(0,0,0,0.1)';e.currentTarget.style.transform='translateY(-2px)';}}
      onMouseLeave={e=>{e.currentTarget.style.boxShadow='0 1px 4px rgba(0,0,0,0.06)';e.currentTarget.style.transform='none';}}
    >
      {/* Row 1: category + score + deadline */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:4}}>
        <span style={{background:cat.bg,color:cat.text,padding:'2px 10px',borderRadius:999,fontSize:11,fontWeight:700}}>
          {cat.emoji} {cat.label}
        </span>
        <div style={{display:'flex',gap:4,alignItems:'center'}}>
          {scoreInfo && (
            <span style={{background:scoreInfo.bg,color:scoreInfo.text,padding:'2px 8px',borderRadius:999,fontSize:11,fontWeight:700}}
              title="Match based on skills, interests & location">
              ⚡{matchScore}%
            </span>
          )}
          {deadlinePassed && <span style={{background:'#fee2e2',color:'#dc2626',padding:'2px 8px',borderRadius:999,fontSize:11,fontWeight:700}}>Expired</span>}
          {deadlineNear   && <span style={{background:'#fef9c3',color:'#a16207',padding:'2px 8px',borderRadius:999,fontSize:11,fontWeight:700}}>⏰ Soon</span>}
        </div>
      </div>

      {/* Row 2: Title */}
      <p style={{margin:0,fontSize:14,fontWeight:700,color:'#111827',lineHeight:1.4}}>
        {title}
      </p>

      {/* Row 3: Org */}
      <p style={{margin:0,fontSize:12,color:'#374151',fontWeight:600,display:'flex',alignItems:'center',gap:4}}>
        <Building2 style={{width:12,height:12,color:'#9ca3af',flexShrink:0}}/>{org}
      </p>

      {/* Row 4: Location + Deadline */}
      <div style={{display:'flex',flexWrap:'wrap',gap:10,fontSize:11,color:'#6b7280'}}>
        <span style={{display:'flex',alignItems:'center',gap:3}}>
          <MapPin style={{width:11,height:11}}/>{location}
        </span>
        <span style={{display:'flex',alignItems:'center',gap:3,color:deadlinePassed?'#dc2626':'#6b7280'}}>
          <Calendar style={{width:11,height:11}}/>{deadline ? `Due: ${formatDate(deadline)}` : 'No deadline'}
        </span>
      </div>

      {/* Row 5: Description — EXACTLY 2 lines, no more */}
      <div style={{
        fontSize:12, color:'#9ca3af', lineHeight:'16px',
        height:'32px', overflow:'hidden', wordBreak:'break-word',
      }}>
        {desc}
      </div>

      {/* Row 6: Actions */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',paddingTop:8,borderTop:'1px solid #f3f4f6',marginTop:'auto'}}>
        <div style={{display:'flex',gap:2}}>
          <button onClick={handleBookmark} disabled={loading}
            style={{padding:6,background:'none',border:'none',cursor:'pointer',color:isBookmarked?'#6366f1':'#9ca3af'}}>
            <Bookmark style={{width:15,height:15,fill:isBookmarked?'#6366f1':'none'}}/>
          </button>
          <a href={link} target="_blank" rel="noopener noreferrer"
            onClick={e=>e.stopPropagation()}
            style={{padding:6,color:'#9ca3af',display:'flex',alignItems:'center'}}>
            <ExternalLink style={{width:15,height:15}}/>
          </a>
        </div>
        <button onClick={handleApply} disabled={loading||isApplied||deadlinePassed}
          style={{
            padding:'6px 14px', borderRadius:8, fontSize:12, fontWeight:700,
            border:'none', cursor:isApplied||deadlinePassed?'default':'pointer',
            background:isApplied?'#dcfce7':deadlinePassed?'#f3f4f6':'#6366f1',
            color:isApplied?'#15803d':deadlinePassed?'#9ca3af':'white',
          }}>
          {loading?'...':isApplied?'✓ Applied':deadlinePassed?'Expired':'Apply Now'}
        </button>
      </div>
    </div>
  );
};

// Cards only redraw when their own opportunity changes (not on every keystroke in the search box)
export default React.memo(OpportunityCard);