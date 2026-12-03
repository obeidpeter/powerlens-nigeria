"""Public right-of-reply records and unsent, document-specific questions for the desk."""
from datetime import date
from html import escape
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOG = ROOT / "editorial/replies/responses.json"
# Subject organisations, funders and regulatory bodies directly attached to each claim.
ORG = {
    "rea": "Rural Electrification Agency", "wb": "World Bank",
    "bpe": "Bureau of Public Enterprises", "power": "Federal Ministry of Power",
    "nbet": "Nigerian Bulk Electricity Trading Plc", "ngx": "Nigerian Exchange Limited",
    "afdb": "African Development Bank", "tcn": "Transmission Company of Nigeria",
    "nerc": "Nigerian Electricity Regulatory Commission", "enugu": "Enugu State Electricity Regulatory Commission",
    "niso": "Nigerian Independent System Operator", "darway": "Darway Coast Nigeria",
    "allon": "All On", "renewvia": "Renewvia Solar Nigeria Limited", "icrc": "Infrastructure Concession Regulatory Commission",
    "cneec": "China National Electric Engineering Company", "sinohydro": "Sinohydro",
    "eximbank": "Export-Import Bank of China",
}
PARTIES = {
    "dares-distributed-renewable-access": ["rea","wb"], "distribution-sector-recovery-program": ["power","bpe","wb"],
    "federal-legacy-power-debt-settlement": ["nbet","ngx"], "national-compact-universal-electricity-access": ["power","afdb"],
    "transmission-project-transformer-capacity-target": ["tcn","wb"], "enugu-intrastate-regulatory-transfer": ["nerc","enugu"],
    "independent-system-and-market-operation": ["nerc","tcn","niso"], "national-metering-coverage": ["nerc"],
    "darway-six-state-award": ["rea","darway"], "bayelsa-dares-allocation": ["rea","darway"],
    "all-on-niger-delta": ["allon"], "akeddei-all-on-grant": ["allon","darway"], "akeddei": ["darway","allon"],
    "ekowe-registration": ["nerc","darway"], "okumbiri-registration": ["nerc","darway"], "toruebeni": ["darway"],
    "bayelsa-grant": ["rea","darway","allon","nerc","wb"], "oloibiri": ["rea","renewvia","allon","nerc"],
    "zungeru": ["power","cneec","sinohydro","icrc","nerc","wb","eximbank"],
}
TRACE = {
    "bayelsa-grant": ("Which mini-grid grant reached Bayelsa?", "/bayelsa-grant.html", "The named site schedule, award-specific payment record and evidence of customer service."),
    "oloibiri": ("Six Months After the Ribbon", "/after-the-ribbon.html", "A signed commissioning record and dated service logs, active accounts and a redacted bill around the six-month checkpoint."),
    "zungeru": ("Zungeru across three presidencies", "/history/zungeru.html", "Dated records of construction, concession, financing and first grid export, with any corrections to the published sequence."),
}

# Request the record each institution would plausibly hold.
REPLY_REQUESTS = {
    ("federal-legacy-power-debt-settlement", "ngx"): "Please confirm the two Series 2 tranche face values, issue and listing dates, and any corrections to the exchange notice.",
    ("federal-legacy-power-debt-settlement", "nbet"): "Please supply the Series 2 issuance or allotment notice and any dated records that distinguish issuance from final payment to creditors.",
    ("dares-distributed-renewable-access", "wb"): "Please confirm the lender disbursement, reporting period and original and current credit closing dates, and indicate whether the published record allocates funds by developer or site.",
    ("bayelsa-grant", "wb"): "Please confirm the national credit disbursement and whether the Bank’s reporting provides any award- or site-level Bayelsa breakdown.",
    ("bayelsa-grant", "nerc"): "Please confirm the Ekowe and Okumbiri registration entries and any public evidence linking those sites to the June 2025 award.",
    ("bayelsa-grant", "allon"): "Please confirm your separate Akeddei award, whether funds were transferred, and any documented site commissioning date.",
    ("oloibiri", "nerc"): "Please confirm the isolated mini-grid registration and any dated operational records publicly available for the six-month checkpoint.",
    ("oloibiri", "rea"): "Please clarify the two commissioning dates in the agency’s announcements and provide the matching site handover or commissioning record.",
    ("zungeru", "sinohydro"): "Please confirm the documented construction agreement, contractor role and handover dates.",
    ("zungeru", "cneec"): "Please confirm the construction scope and the recorded agreement or handover dates.",
    ("zungeru", "icrc"): "Please confirm the operating concession decision and the underlying public project reference.",
    ("zungeru", "nerc"): "Please confirm the date of first grid export and the scope of the published quarterly generation figures.",
    ("zungeru", "eximbank"): "Please identify dated financing documents or disbursement records for the Zungeru plant.",
    ("zungeru", "wb"): "Please confirm the source and scope of the construction and financing details in the Bank’s historical project study.",
}


def read_log():
    items = {}
    for entry in json.loads(LOG.read_text()):
        record, org = entry["record"], entry["organisation"]
        if org not in PARTIES[record] or (record,org) in items:
            raise ValueError("Unknown or duplicate reply record")
        asked, deadline = [date.fromisoformat(entry[key]) for key in ("dateAsked","deadline")]
        if deadline < asked or entry["channel"] not in ("Email","Letter","Telephone","Public form"):
            raise ValueError("Check contact date, deadline and channel")
        if entry["status"] not in ("Invited","Replied","Declined","No reply by deadline"):
            raise ValueError("Check reply status")
        if (entry["status"] == "Replied") != bool(entry.get("reply")):
            raise ValueError("Publish reply text only for a received response")
        items[(record,org)] = entry
    return items

def reply_rows(record,log):
    return [dict(organisation=ORG[o],dateAsked=None,channel=None,deadline=None,status="No invitation recorded",reply=None) |
            {k:v for k,v in log.get((record,o),{}).items() if k not in ("record","organisation")} for o in PARTIES[record]]

def reply_html(record,log):
    lines=[]
    for row in reply_rows(record,log):
        statement=escape(row["status"])
        if row["dateAsked"]:
            statement=f'Asked {escape(row["dateAsked"])} via {escape(row["channel"])}. Reply due {escape(row["deadline"])}. {statement}'
        if row["reply"]:
            statement+=f' · {escape(row["reply"])}'
        lines.append(f'<li><strong>{escape(row["organisation"])}</strong> · {statement}.</li>')
    return '<details class="mon-replies"><summary>Organisation responses</summary><ul>'+''.join(lines)+'</ul></details>'

def draft_letters(records):
    claims={r["id"]:(r["title"],r["url"],r["proofNeeded"]) for r in records} | TRACE
    folder=ROOT / "editorial/replies/drafts"
    folder.mkdir(parents=True,exist_ok=True)
    for org,name in ORG.items():
        sections=[]
        for record,parties in PARTIES.items():
            if org in parties:
                title,url,proof=claims[record]
                proof=REPLY_REQUESTS.get((record,org),proof)
                sections.append(f'### {title}\n\nPowerLens page: {url}\n\nDocument or clarification requested: {proof}')
        body=f'# Draft request for comment — {name}\n\nUnsent editorial draft. No deadline has been set.\n\nDear {name} team,\n\nPowerLens Nigeria is reviewing the following electricity records. We welcome corrections to our interpretation, supporting documents and a statement you would like us to quote. Please identify the record, reporting date and geographic scope in any response, and redact personal information.\n\n'+'\n\n'.join(sections)+'\n\nThank you,\n\nPowerLens Nigeria editorial desk\n'
        (folder/(org+'.md')).write_text(body)

