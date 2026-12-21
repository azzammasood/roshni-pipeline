-- Crowd outage reports per Pakistan day, all feeders together, with the refusals of that day.
-- Descriptive counts of what people pressed; never a measured or confirmed outage.
with reports as (
    select
        r.report_date,
        count(distinct r.feeder_id) as feeders_reporting,
        count(distinct case when f.feeder_id is null then r.feeder_id end) as feeders_not_listed,
        sum(r.off_reports) as off_reports,
        sum(r.back_reports) as back_reports,
        sum(r.low_reports) as low_reports
    from {{ ref('stg_crowd_report_daily') }} as r
    left join {{ ref('dim_feeder') }} as f on f.feeder_id = r.feeder_id
    group by r.report_date
),

refused as (
    select report_date, sum(rejected) as rejected
    from {{ ref('stg_crowd_report_rejected') }}
    group by report_date
)

select
    coalesce(r.report_date, x.report_date) as report_date,
    coalesce(r.feeders_reporting, 0) as feeders_reporting,
    coalesce(r.feeders_not_listed, 0) as feeders_not_listed,
    coalesce(r.off_reports, 0) as off_reports,
    coalesce(r.back_reports, 0) as back_reports,
    coalesce(r.low_reports, 0) as low_reports,
    coalesce(x.rejected, 0) as rejected
from reports as r
full outer join refused as x on x.report_date = r.report_date
