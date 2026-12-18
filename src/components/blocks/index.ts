/** Components available in every case study and research MDX file, without imports. */
import PH from '../PH.astro';
import Figure from './Figure.astro';
import Quote from './Quote.astro';
import Callout from './Callout.astro';
import Table from './Table.astro';
import H2 from './H2.astro';
import Findings from './Findings.astro';
import MediationDiagram from './MediationDiagram.astro';
import FrameworkGrid from './FrameworkGrid.astro';
import BarChart from './BarChart.astro';
import ScreePlot from './ScreePlot.astro';
import Steps from './Steps.astro';
import FactorSplit from './FactorSplit.astro';
import SurveyCard from './SurveyCard.astro';
import SpriteGrid from './SpriteGrid.astro';

export const mdxComponents = {
  PH,
  Figure,
  Quote,
  Callout,
  Findings,
  MediationDiagram,
  FrameworkGrid,
  BarChart,
  ScreePlot,
  Steps,
  FactorSplit,
  SurveyCard,
  SpriteGrid,
  table: Table,
  h2: H2,
};
