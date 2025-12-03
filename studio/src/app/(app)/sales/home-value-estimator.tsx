'use client';

import { useState, useMemo, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Calculator, Home } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const valuationData = {
  conditions: {
    '1': '⋆ (1-Star) - Major rehab needed',
    '2': '⋆⋆ (2-Star) - Needs significant repairs',
    '3': '⋆⋆⋆ (3-Star) - Needs moderate updates',
    '4': '⋆⋆⋆⋆ (4-Star) - Needs minor cosmetic updates',
    '5': '⋆⋆⋆⋆⋆ (5-Star) - Move-in ready',
  },
  wholesale: {
    '1980s': {
      '1': { min: 1.68, max: 2.24 },
      '2': { min: 2.80, max: 3.36 },
      '3': { min: 4.48, max: 5.04 },
      '4': { min: 6.16, max: 6.72 },
      '5': { min: 7.28, max: 7.84 },
    },
    '1990s': {
      '1': { min: 4.00, max: 5.00 },
      '2': { min: 6.00, max: 7.00 },
      '3': { min: 9.00, max: 10.00 },
      '4': { min: 12.00, max: 13.00 },
      '5': { min: 15.00, max: 16.00 },
    },
    '2000s': {
      '1': { min: 9.00, max: 10.00 },
      '2': { min: 11.00, max: 12.00 },
      '3': { min: 15.00, max: 16.00 },
      '4': { min: 19.00, max: 20.00 },
      '5': { min: 23.00, max: 24.00 },
    },
    '2010s': {
      '1': { min: 10.21, max: 10.99 },
      '2': { min: 18.05, max: 18.84 },
      '3': { min: 22.77, max: 23.55 },
      '4': { min: 32.19, max: 32.97 },
      '5': { min: 33.76, max: 34.54 },
    },
  },
};

type Decade = keyof typeof valuationData.wholesale;
type Condition = keyof typeof valuationData.conditions;

interface ValuationResult {
    squareFootage: number;
    condition: string;
    decade: string;
    pricePerSqFt: {
        min: number;
        max: number;
    };
    marketValue: {
        min: number;
        max: number;
    };
    wholesaleValue: {
        min: number;
        max: number;
    };
}

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);
}

export function HomeValueEstimator() {
    const [width, setWidth] = useState(0);
    const [length, setLength] = useState(0);
    const [squareFootage, setSquareFootage] = useState(0);
    const [decade, setDecade] = useState<Decade>('2000s');
    const [condition, setCondition] = useState<Condition>('3');
    const [result, setResult] = useState<ValuationResult | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (width > 0 && length > 0) {
            setSquareFootage(width * length);
        }
    }, [width, length]);

    const calculateValue = () => {
        if (!squareFootage || !decade || !condition) {
            setError('Please ensure all fields are filled out before calculating.');
            setResult(null);
            return;
        }
        setError('');

        const priceData = valuationData.wholesale[decade][condition];
        
        const marketMin = squareFootage * priceData.min;
        const marketMax = squareFootage * priceData.max;

        const wholesaleMin = marketMin * 0.44; // 56% less
        const wholesaleMax = marketMax * 0.44; // 56% less

        setResult({
            squareFootage: squareFootage,
            condition: valuationData.conditions[condition],
            decade: `${decade}`,
            pricePerSqFt: {
                min: priceData.min,
                max: priceData.max,
            },
            marketValue: {
                min: Math.round(marketMin),
                max: Math.round(marketMax),
            },
            wholesaleValue: {
                min: Math.round(wholesaleMin),
                max: Math.round(wholesaleMax),
            },
        });
    }

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <Card>
            <CardHeader>
              <CardTitle>Wholesale Purchase Price Calculator</CardTitle>
              <CardDescription>
                Use this tool to calculate the target wholesale purchase price based on the home's dimensions, age, and condition.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              <div className="md:col-span-2 grid grid-cols-3 gap-4">
                 <div>
                    <Label htmlFor="width">Width (ft)</Label>
                    <Input id="width" type="number" value={width || ''} onChange={(e) => setWidth(Number(e.target.value))} placeholder="e.g., 16" />
                 </div>
                  <div>
                    <Label htmlFor="length">Length (ft)</Label>
                    <Input id="length" type="number" value={length || ''} onChange={(e) => setLength(Number(e.target.value))} placeholder="e.g., 76" />
                 </div>
                 <div>
                    <Label htmlFor="sqFt">Square Footage</Label>
                    <Input id="sqFt" type="number" value={squareFootage || ''} onChange={(e) => setSquareFootage(Number(e.target.value))} className="font-bold" />
                 </div>
              </div>

              <div className="md:col-span-1">
                <Label htmlFor="decade">Year Range</Label>
                <Select value={decade} onValueChange={(v) => setDecade(v as Decade)}>
                    <SelectTrigger id="decade">
                        <SelectValue placeholder="Select year range" />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.keys(valuationData.wholesale).map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                    </SelectContent>
                </Select>
              </div>
              <div className="md:col-span-1">
                <Label htmlFor="condition">Condition Rating</Label>
                <Select value={condition} onValueChange={(v) => setCondition(v as Condition)}>
                    <SelectTrigger id="condition">
                        <SelectValue placeholder="Select condition" />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.entries(valuationData.conditions).map(([key, value]) => (
                            <SelectItem key={key} value={key}>
                                {value.split(' - ')[0]}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
              </div>
            </CardContent>
            <CardFooter className="flex-col items-end gap-4">
                 {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="button" onClick={calculateValue} size="lg">
                    <Calculator className="mr-2 h-4 w-4" />
                    Calculate Price
                </Button>
            </CardFooter>
          </Card>
      </div>
      <div className="space-y-6">
        <Card className="flex flex-col sticky top-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle>Estimation Results</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="flex-grow">
            {result ? (
              <div className="space-y-4">
                <div className="text-center border-b pb-4">
                    <p className="text-sm text-muted-foreground">Target Wholesale Purchase Price</p>
                    <p className="text-3xl font-bold tracking-tight text-primary">
                        {formatCurrency(result.wholesaleValue.min)} - {formatCurrency(result.wholesaleValue.max)}
                    </p>
                </div>
                <div className='text-sm space-y-2'>
                    <h4 className="font-medium mb-2">Calculation Breakdown:</h4>
                    <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Estimated Market Value:</span> 
                        <span className="font-semibold">{formatCurrency(result.marketValue.min)} - {formatCurrency(result.marketValue.max)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Wholesale Discount:</span> 
                        <span className="font-semibold">56%</span>
                    </div>
                     <hr className="my-2"/>
                    <div className="flex justify-between"><span>Square Footage:</span> <span>{result.squareFootage.toLocaleString()} sq ft</span></div>
                    <div className="flex justify-between"><span>Price per Sq Ft:</span> <span>{formatCurrency(result.pricePerSqFt.min)} - {formatCurrency(result.pricePerSqFt.max)}</span></div>
                    <div className="flex justify-between"><span>Year Range:</span> <span>{result.decade}</span></div>
                    <div className="flex justify-between"><span>Condition:</span> <span className="text-right">{result.condition}</span></div>
                </div>
              </div>
            ) : (
               <div className="flex h-full min-h-[200px] items-center justify-center rounded-md border border-dashed">
                <div className="text-center text-muted-foreground">
                  <Home className="mx-auto h-12 w-12" />
                  <p className="mt-4">Your price estimate will appear here.</p>
                </div>
              </div>
            )}
          </CardContent>
           <CardFooter className="flex-col items-start gap-2 text-xs text-muted-foreground">
             <p>This is an estimated wholesale purchase price. Final offer may vary.</p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
