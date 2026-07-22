export interface Candidate {
  id: number;
  name: string;
  party?: string;
  color?: string;
}

export interface District {
  id: number;
  name: string;
}

export interface PollingStation {
  id: number;
  name: string;
  districtId: number; // reference to District.id
  voters: number;
  voted: number;
  ballots_received: number;
  ballots_used: number;
  ballots_good: number;
  ballots_bad: number;
  ballots_no_vote: number;
  ballots_remaining: number;
  candidate_votes: { [candidateId: number]: number };
}

export interface ElectionData {
  title: string;
  subTitle: string;
  districtName: string;
  candidates: Candidate[];
  stations: PollingStation[];
  districts: District[];
  electionDate?: string;
  electionTime?: string;
  campaignSlogan?: string;
  ectName?: string;
  ectUrl?: string;
  ectPhone?: string;
}
