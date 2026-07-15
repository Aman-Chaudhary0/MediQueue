import React from 'react'
import Navbar from '../../components/Navbar'
import HomeHeroSection from '../../components/common/HomeHeroSection'
import HomeHowWorks from '../../components/common/HomeHowWorks'
import HomeWhyChoose from '../../components/common/HomeWhyChoose'

const Home = () => {

// ==========================================================================================================================================================================

    return (
        <div className='min-h-screen'>
            <Navbar />

            <main className='bg-gray-100/60 pb-12 sm:pb-16'>

                <HomeHeroSection />

                <div className='mq-page-shell'>
                    <HomeHowWorks />
                </div>

                <div className='mq-page-shell'>
                    <HomeWhyChoose />
                </div>
              

            </main>

        </div>
    )
}

export default Home