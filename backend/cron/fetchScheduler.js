const cron = require("node-cron");
const {
  fetchRemotive, fetchRemoteOK, fetchArbeitnow, fetchHackerNews,
  fetchHackerEarth, fetchCTFtime, fetchDevTo,
  fetchJobicy, fetchOpportunityDesk, fetchYouthOpportunities,
  fetchCourseraFree, fetchGoogleDev,
  fetchWWRInternships, fetchWWRJobs,
  fetchMoreScholarships, fetchFellowships, fetchTechWorkshops,
} = require("../utils/freeOpportunityFetcher");
const saveOpportunities = require("../utils/saveOpportunities");

const SOURCES = [
  // Jobs
  { name: "Remotive",              fn: fetchRemotive        },
  { name: "RemoteOK",              fn: fetchRemoteOK        },
  { name: "Arbeitnow",             fn: fetchArbeitnow       },
  { name: "HackerNews Hiring",     fn: fetchHackerNews      },
  { name: "WeWorkRemotely Jobs",   fn: fetchWWRJobs         },
  // Hackathons / Events
  { name: "HackerEarth",          fn: fetchHackerEarth      },
  { name: "CTFtime",              fn: fetchCTFtime           },
  { name: "Dev.to Events",        fn: fetchDevTo             },
  // Internships
  { name: "Jobicy Internships",   fn: fetchJobicy            },
  { name: "WWR Internships",      fn: fetchWWRInternships    },
  // Scholarships
  { name: "OpportunityDesk",      fn: fetchOpportunityDesk  },
  { name: "OppDesk Scholarships", fn: fetchMoreScholarships  },
  { name: "Fellowships",          fn: fetchFellowships       },
  { name: "YouthOp",              fn: fetchYouthOpportunities},
  // Training / Workshops
  { name: "Coursera",             fn: fetchCourseraFree      },
  { name: "Google Dev",           fn: fetchGoogleDev         },
  { name: "Tech Workshops",       fn: fetchTechWorkshops     },
];

async function runFetch() {
  console.log("\n🔄 Fetching all opportunity sources...");
  const results = await Promise.allSettled(SOURCES.map(s => s.fn()));

  let all = [];
  const counts = { Job: 0, Internship: 0, Event: 0, Training: 0, Scholarship: 0 };

  results.forEach((result, i) => {
    if (result.status === "fulfilled" && result.value.length > 0) {
      console.log(`  ✅ ${SOURCES[i].name}: ${result.value.length} items`);
      result.value.forEach(o => { counts[o.category] = (counts[o.category] || 0) + 1; });
      all = all.concat(result.value);
    } else {
      const err = result.reason?.message || "0 items";
      console.log(`  ⚠️  ${SOURCES[i].name}: ${err}`);
    }
  });

  if (all.length > 0) {
    await saveOpportunities(all);
    console.log(`\n✅ Total: ${all.length} opportunities`);
    console.log(`   💼 Jobs: ${counts.Job||0} | 🎓 Internships: ${counts.Internship||0} | 💻 Events: ${counts.Event||0} | 🛠 Training: ${counts.Training||0} | 🏆 Scholarships: ${counts.Scholarship||0}\n`);
  }
}

// A server that has just woken up should answer people first, then fetch
const STARTUP_DELAY_MS = 60 * 1000;
setTimeout(runFetch, STARTUP_DELAY_MS);
cron.schedule("0 6 * * *", runFetch);
module.exports = { runFetch };