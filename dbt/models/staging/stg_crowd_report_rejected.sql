-- Crowd outage reports the Worker refused, per Pakistan day and reason.
select
    cast(report_date as date) as report_date,
    reason,
    cast(rejected as integer) as rejected,
    source_file,
    source_sha256,
    fetched_at
from {{ source('parsed', 'crowd_report_rejected') }}
