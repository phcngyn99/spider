'use strict';
Crawler.documents = [
  ['systems','Linux / Scheduler and I/O','LNX-04',
    'A runnable task can migrate between cores when a queue grows uneven. Pin the worker only when cache locality outweighs the spare capacity on another core.',
    'sched_setaffinity()', 'perf stat -e context-switches ./worker',
    'A useful latency trace separates time on the run queue from time blocked on storage. A rising queue often matters more than a busy core.',
    '/proc/pressure/io'],
  ['systems','Containers / Image layers','OCI-12',
    'A content address identifies bytes independently of the tag that resolves to them. Reuse stable layers and put frequently edited files near the end of the build.',
    'sha256:d3c43a', 'docker image inspect ingest:local',
    'Each writable mount has a different lifetime from the process. Put durable state on a volume and pass configuration through an explicit mount.',
    'https://opencontainers.org/'],
  ['systems','Kubernetes / Reconciliation','K8S-21',
    'A controller compares observed objects with the desired state and makes one small correction. Retrying that correction should be safe after an interrupted write.',
    'resourceVersion', '{"replicas": 3, "strategy": "RollingUpdate"}',
    'A readiness probe describes when a workload may receive requests. Keep its dependencies short so healthy replicas stay available during an incident.',
    'kubectl rollout status deploy/ingest'],
  ['systems','Distributed systems / Quorums','DS-09',
    'A quorum intersects any other majority for the same membership. Store a term with the vote so evidence from older leaders cannot renew a lease.',
    'appendEntries()', '{"term": 42, "commit_index": 815}',
    'When a node rejoins, replay the log after the snapshot index. Preserve the order between publishing the new snapshot and deleting retained log segments.',
    'https://raft.github.io/'],
  ['data','Data engineering / Watermarks','DE-17',
    'A watermark estimates progress in event time. A late record can revise a result if the corresponding window still retains state.',
    'advance_watermark()', '{"event_time": "11:04:18Z", "partition": 4}',
    'Name output partitions by the time interval they cover. Record the input offsets used for each materialized version so a replay can be compared.',
    'window_start / event_time'],
  ['data','Database internals / Page layout','DB-33',
    'A slotted page keeps a stable directory while row bytes move during compaction. The directory maps the logical slot to the current offset.',
    'compact_page()', 'CHECKSUM(page_id, page_bytes)',
    'Split a crowded index page around a separator. Readers need a valid route through the structure while parent links catch up.',
    'page_lsn'],
  ['data','PostgreSQL / Visibility','PG-08',
    'A transaction snapshot provides a boundary for visible row versions. An index can avoid a heap lookup when the visibility map says the page is all-visible.',
    'heap_page_prune()', 'SELECT id FROM journal ORDER BY id LIMIT 64;',
    'Vacuum can reclaim dead tuples after the oldest relevant snapshot advances. Track persistent transactions before tuning worker frequency.',
    'https://www.postgresql.org/docs/'],
  ['data','Apache Kafka / Offset commits','KF-18',
    'A consumer tracks its next offset independently for each assigned partition. Commit progress after the downstream write is durable.',
    'commitSync()', '{"topic": "journal", "partition": 2, "offset": 1048}',
    'A new owner should resume using the committed position. Idempotent writes help when delivery overlaps a rebalance or retry.',
    'https://kafka.apache.org/'],
  ['systems','Networking / Queue discipline','NET-26',
    'A queue hides a short burst, but a deep queue increases latency once the outgoing link saturates. Sample departure times alongside offered load.',
    'enqueue_packet()', 'ss -tin state established',
    'Flow scheduling keeps a bulk transfer from starving sparse requests. Inspect the distribution by flow before attributing delay to a single hop.',
    'tcp_info'],
  ['systems','Computer science / Graph traversal','CS-16',
    'Breadth-first traversal visits an unweighted graph in layers. Mark a vertex when enqueuing it to bound repeated work on converging edges.',
    'visit_neighbors()', 'frontier <- neighbors \\ visited',
    'A compact adjacency list saves space on sparse graphs. Sorted neighbors make traversal traces reproducible when input order varies.',
    'O(V + E)'],
  ['systems','HTTP / Conditional requests','HTTP-07',
    'A validator lets the client ask whether its cached representation remains current. A strong validator identifies the exact bytes of a representation.',
    'If-None-Match', 'curl -I https://example.org/manifest',
    'Select cache keys using the headers that affect the response. Keep request retries bounded when an upstream is already overloaded.',
    'https://www.rfc-editor.org/rfc/rfc9110'],
  ['systems','Operating systems / Page faults','OS-24',
    'A file-backed mapping can establish a virtual range before the data is resident. The first access may fault and load the corresponding page.',
    'mmap()', 'vm_stat 1',
    'Copy-on-write shares a page until a writer needs a private copy. A protection fault can therefore be part of normal execution.',
    'MAP_PRIVATE'],
  ['data','Computer vision / Image pyramid','CV-14',
    'An image pyramid reduces spatial resolution in stages. Apply a low-pass filter before downsampling to limit aliasing of high-frequency edges.',
    'gaussian_reduce()', '{"levels": 4, "sigma": 1.2, "stride": 2}',
    'Estimate displacement first on a coarse grid, then refine it at larger resolutions. Reject matches with weak or ambiguous gradients.',
    'pyramid[level + 1]']
];

Crawler.documentLines = (doc, width, revision) => {
  const [category, title, id, lead, symbol, command, follow, reference] = doc;
  const wikipedia = id.startsWith('WP-');
  const paragraphs = wikipedia || revision % 2 === 0 ? [lead, follow] : [follow, lead];
  const lines = [];
  const token = (text, kind = '') => ({ text, kind });
  const wrap = text => {
    let line = '';
    for (const word of text.split(' ')) {
      if (line && line.length + word.length + 1 > width) {
        lines.push([token(line)]);
        line = '';
      }
      line += (line ? ' ' : '') + word;
    }
    if (line) lines.push([token(line)]);
  };
  lines.push([token(title.slice(0, width), 'heading')]);
  lines.push([token('[' + id + ']', 'cite'), token(wikipedia ? '  Wikipedia lead / CC BY-SA 4.0' : '  ' + category + ' / revision ' + String(revision).padStart(2, '0'), 'meta')]);
  if (paragraphs[0]) wrap(paragraphs[0]);
  lines.push([token(symbol.slice(0, width), 'code')]);
  for (let offset = 0; offset < command.length; offset += width) {
    lines.push([token(command.slice(offset, offset + width), 'command')]);
  }
  if (paragraphs[1]) wrap(paragraphs[1]);
  lines.push([]);
  return lines;
};
