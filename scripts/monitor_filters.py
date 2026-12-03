"""Reader filters on the dated milestones and the unanswered question for each record."""
import json
from html import escape
from urllib.parse import urlencode

STAGES = {
    "target": ("Target or estimate", ("Planned installations","Connection target","Capacity target","Commitment published","Estimated baseline","Final outcome unverified","Proposed connections")),
    "award": ("Agreement or award", ("Grant agreements signed","Signing reported","Grant approved and announced","State named in award","Second phase announced")),
    "finance": ("Financing or settlement", ("Financing approved","Programme funds disbursed","Loan signed","Series 2 exchange listing","Settlement plan approved")),
    "regulatory": ("Regulatory action", ("Transfer ordered","Order effective","Registration approved","Inauguration")),
    "installation": ("Installation or capacity reported", ("Installations reported","Capacity reported","Installation reported","Developer-listed installation")),
    "operation": ("Service or operations reported", ("Reported service","Completion reported","Operations reported","Metering coverage")),
}
GAPS = {
    "site-delivery": "Site delivery still unverified",
    "payment": "Payment to recipient still unverified",
    "local-service": "Local service or customer outcome still unverified",
    "completion": "Final quantity or completion still unverified",
}
# These tags describe the missing document in this edition. They do not describe the actual outcome.
RECORD_GAPS = {
    "dares-distributed-renewable-access": ("payment",), "distribution-sector-recovery-program": ("local-service",),
    "federal-legacy-power-debt-settlement": ("payment",), "national-compact-universal-electricity-access": ("completion",),
    "transmission-project-transformer-capacity-target": ("completion",), "enugu-intrastate-regulatory-transfer": ("local-service",),
    "independent-system-and-market-operation": ("local-service",), "national-metering-coverage": ("local-service",),
    "darway-six-state-award": ("site-delivery","payment"), "bayelsa-dares-allocation": ("site-delivery","payment","local-service"),
    "all-on-niger-delta": ("site-delivery","local-service"), "akeddei-all-on-grant": ("site-delivery","payment"),
    "akeddei": ("site-delivery","local-service"), "ekowe-registration": ("site-delivery","local-service"),
    "okumbiri-registration": ("site-delivery","local-service"), "toruebeni": ("site-delivery","local-service"),
}

def ledger_search_index(records, sources):
    def words(*parts):
        return " ".join(str(p) for p in parts if p is not None)
    stages_by_event={event:stage for stage,(_,events) in STAGES.items() for event in events}
    result=[]
    for r in records:
        terms=[r["title"],r["geography"],r["owner"],r["kind"],r["question"],r["proofNeeded"],r.get("currentTarget"),r["originalDeadline"],r["revisedDeadline"],r.get("deadlineNote")]
        milestones=r["milestones"]
        for m in milestones:
            src=sources[m["sourceId"]]
            terms.extend([m["stage"],m["date"],m["detail"],m["locator"],m["basis"],m.get("value"),m.get("unit"),m.get("financialStage"),src["title"],src["publisher"]])
        gaps=RECORD_GAPS.get(r["id"], ())
        terms.extend(GAPS[gap] for gap in gaps)
        result.append(dict(id=r["id"],kind=r["kind"],owner=r["owner"],text=words(*terms),stage=sorted({stages_by_event.get(m["stage"],"other") for m in milestones}),gap=gaps,
                           money=sorted({m["financialStage"] for m in milestones if m.get("financialStage")})))
    return result

def control(name,title,any_label,entries):
    options=''.join(f'<option value="{escape(value,quote=True)}">{escape(label)}</option>' for value,label in entries)
    return f'<label>{escape(title)}<select name="{name}"><option value="">{escape(any_label)}</option>{options}</select></label>'

def filters(records,sources):
    index=ledger_search_index(records,sources)
    stage_labels=[(k,v[0]) for k,v in STAGES.items()]
    if any("other" in r["stage"] for r in index):
        stage_labels.append(("other","Other documented milestone"))
    controls=[control(k,label,any_label,((x,x) for x in sorted({r[k] for r in records}))) for k,label,any_label in
              [('kind','Record type','All record types'),('owner','Responsible institution','All institutions')]]
    controls.extend([
        control('stage','Milestone reached or reported','All milestone stages',stage_labels),
        control('gap','Evidence still needed','All evidence gaps',GAPS.items()),
        control('money','Money stage','All money stages',((x,x) for x in sorted({m for r in index for m in r['money']}))),
    ])
    sample=urlencode({'q':'Bayelsa','kind':'Award','gap':'site-delivery'})
    return f'''<p class="mon-example">Explore <a id="monitor-example" href="/monitor-ledger.html?{escape(sample,quote=True)}">Bayelsa awards where site delivery is still unverified</a>.</p>
    <form id="ledger-filters" class="mon-filters" action="/monitor-ledger.html" method="get" role="search" aria-label="Search and filter promise records">
    <label>Search records and milestones<input type="search" name="q" maxlength="180" value="" placeholder="Community, project or evidence"></label>{controls[0]}
    <details id="ledger-more"><summary>Filter by institution, milestone or funding</summary><div class="mon-filter-grid">{''.join(controls[1:])}</div></details>
    <div class="mon-filter-actions"><button type="submit">Apply filters</button><a href="/monitor-ledger.html" id="ledger-clear">Clear filters</a></div></form>
    <p id="ledger-status" role="status" aria-live="polite">{len(index)} records</p>
    <div id="ledger-sharing" class="mon-share" hidden><button type="button" id="ledger-copy">Copy view link</button><button type="button" id="ledger-share" hidden>Share view</button><span id="ledger-share-feedback" role="status"></span><label id="ledger-manual-copy" hidden>View address<input readonly type="url" id="ledger-view-link"></label></div>
    <p id="ledger-outside" hidden>This linked record is outside the selected filters. <a href="/monitor-ledger.html">Open the record in the full tracker</a>.</p>
    <p class="mon-date">Milestones reviewed 1 December 2026. Closing-date and bond sources checked 3 December 2026. Evidence gaps identify what the published records still need to establish.</p>
    <script type="application/json" id="monitor-search-index">{json.dumps(index,ensure_ascii=False,separators=(',',':')).replace('<',chr(92)+'u003c')}</script>'''

def gap_note(r):
    labels=[GAPS[x] for x in RECORD_GAPS.get(r['id'],())]
    return '<p class="mon-gap"><strong>Evidence gaps</strong> · '+escape(' · '.join(labels))+'</p>' if labels else ''
