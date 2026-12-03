# Electricity logger observations

Start with the blank logger-observations.csv in this directory. Enter one non-overlapping interval per site, source and Nigerian local day. An interval includes the first timestamp and excludes the end timestamp. Use +01:00 and split overnight observations at midnight.

**Evidence.** Use pseudonymous site and evidence codes. Retain the original instrument export privately. Record the placement, sensor type, sampling interval and how the source was distinguished in measurement_method. A logger on a shared, switched or unknown circuit cannot establish public-grid hours; use mixed_or_unknown. An unsourced recollection belongs in the interview evidence register.

**Units.** observed_minutes counts minutes for which the sensor produced interpretable readings. energised_minutes counts the subset of those minutes during which power was detected. Leave wholly unobserved dates out of the measurement file and list them as gaps in the report. Observed loss of supply is zero energised minutes with positive observed minutes. Voltage availability does not measure energy consumed in kilowatt-hours. Do not sum across different supply circuits as if they were one observation.

**Output.** Run `python editorial/fieldwork/logger_summary.py private-observations.csv` from the repository root to print one row per measured site-day and source. uncovered_hours is 24 minus the observed hours for that source; it includes time outside the recording window. Prepare separate public aggregates only after checking permissions and whether the group is large enough to avoid identifying any participant.
